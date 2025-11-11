import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { database } from '../firebase';
import { initialSettings, Settings } from '../types';
import { Briefcase, User, Hash, CheckCircle, XCircle, ArrowRight, Camera, RefreshCw } from 'lucide-react';

declare const firebase: any;

const InputField: React.FC<{icon: React.ReactNode, type: string, placeholder: string, value: string, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void}> = 
({icon, type, placeholder, value, onChange}) => (
    <div className="relative">
        {icon}
        <input
            type={type}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            required
            className="w-full pl-10 pr-3 py-3 bg-gray-50 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
        />
    </div>
);

// Haversine distance formula
function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // metres
  const φ1 = lat1 * Math.PI/180;
  const φ2 = lat2 * Math.PI/180;
  const Δφ = (lat2-lat1) * Math.PI/180;
  const Δλ = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c; // in metres
}

const MemberCheckInPage: React.FC = () => {
    const { adminId } = useParams<{ adminId: string }>();
    const [name, setName] = useState('');
    const [memberId, setMemberId] = useState('');
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const [adminSettings, setAdminSettings] = useState<Settings | null>(null);
    const [isCameraOpen, setIsCameraOpen] = useState(false);
    const [capturedImage, setCapturedImage] = useState<string | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    useEffect(() => {
        if (adminId) {
            const settingsRef = database.ref(`users/${adminId}/settings`);
            settingsRef.once('value', snapshot => {
                setAdminSettings({ ...initialSettings, ...snapshot.val() });
            });
        }
    }, [adminId]);

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
            }
            streamRef.current = stream;
            setIsCameraOpen(true);
        } catch (err) {
            setMessage({ type: 'error', text: 'Camera access denied. Please enable camera permissions in your browser.' });
        }
    };

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
        }
        setIsCameraOpen(false);
    };

    const captureImage = () => {
        if (videoRef.current) {
            const canvas = document.createElement('canvas');
            canvas.width = videoRef.current.videoWidth;
            canvas.height = videoRef.current.videoHeight;
            canvas.getContext('2d')?.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
            setCapturedImage(canvas.toDataURL('image/jpeg'));
            stopCamera();
        }
    };

    const getTodayDateString = () => new Date().toISOString().split('T')[0];

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setMessage(null);

        if (!adminId) {
            setMessage({ type: 'error', text: 'Invalid check-in link. Admin ID is missing.' });
            setLoading(false);
            return;
        }

        try {
            const secondDbUrl = 'https://vicasbase-bc076-default-rtdb.firebaseio.com';
            const sessionResponse = await fetch(`${secondDbUrl}/sessions/${adminId}.json`);
            if (!sessionResponse.ok) {
                 throw new Error('Could not retrieve session information. Please try again later.');
            }
            const sessionData = await sessionResponse.json();


            if (!sessionData || !sessionData.isActive) {
                setMessage({ type: 'error', text: 'Attendance session is not active.' });
                setLoading(false);
                return;
            }
            
            // Geolocation check
            const memberLocation = await new Promise<{ lat: number, lon: number }>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(
                    pos => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
                    err => reject(err),
                    { enableHighAccuracy: true }
                );
            }).catch(err => {
                throw new Error(`Location access denied. Please enable location services. (${err.message})`);
            });

            const distance = getDistance(
                memberLocation.lat, memberLocation.lon,
                sessionData.location.lat, sessionData.location.lon
            );
            
            if (distance > sessionData.maxDistance) {
                setMessage({ type: 'error', text: `Check-in failed. You are ${Math.round(distance)}m away from the location, which is beyond the allowed ${sessionData.maxDistance}m range.` });
                setLoading(false);
                return;
            }

            if (sessionData.code !== code) {
                setMessage({ type: 'error', text: 'Invalid attendance code.' });
                setLoading(false);
                return;
            }
            
            const today = getTodayDateString();
            const attendanceRef = database.ref(`attendance/${adminId}/${today}/${memberId.toUpperCase()}`);
            await attendanceRef.set({
                name,
                checkInTime: firebase.database.ServerValue.TIMESTAMP,
                imageUrl: capturedImage,
            });

            // Save to second database
            try {
                const secondDbUrl = 'https://vicasbase-bc076-default-rtdb.firebaseio.com/settings.json';
                const attendanceDataForHttp = {
                    name,
                    checkInTime: new Date().toISOString(),
                    imageUrl: capturedImage,
                    memberId: memberId.toUpperCase(),
                    adminId,
                    date: today,
                };
                await fetch(secondDbUrl, {
                    method: 'POST',
                    body: JSON.stringify(attendanceDataForHttp),
                    headers: { 'Content-Type': 'application/json' }
                });
            } catch (httpError) {
                console.error("Failed to save attendance to second database:", httpError);
            }

            setMessage({ type: 'success', text: 'Check-in successful! Your attendance has been recorded.' });
            setName('');
            setMemberId('');
            setCode('');

        } catch (error: any) {
            console.error('Check-in error:', error);
            setMessage({ type: 'error', text: error.message || 'An unexpected error occurred. Please try again.' });
        } finally {
            setLoading(false);
        }
    };


    if (message?.type === 'success') {
        return (
             <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
                 <div className="w-full max-w-md text-center">
                    <div className="bg-white shadow-lg rounded-xl p-8">
                        <CheckCircle className="mx-auto h-16 w-16 text-green-500" />
                        <h2 className="mt-6 text-2xl font-bold text-gray-900">
                            Success!
                        </h2>
                        <p className="mt-2 text-gray-600">{message.text}</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
            <div className="w-full max-w-md">
                 <div className="text-center mb-8">
                    <Briefcase className="mx-auto h-12 w-12 text-indigo-600" />
                    <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
                        NYSC Member Check-in
                    </h2>
                    <p className="mt-2 text-sm text-gray-600">
                        Enter your details to record your attendance.
                    </p>
                </div>
                <div className="bg-white shadow-lg rounded-xl p-8">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <InputField icon={<User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="text" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
                        <InputField icon={<User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="text" placeholder="Member ID (e.g., NYSC/XX/1234)" value={memberId} onChange={(e) => setMemberId(e.target.value)} />
                        
                        {adminSettings?.cameraVerification && (
                            <div className="space-y-3 p-4 border rounded-lg bg-gray-50">
                                <h3 className="text-center font-medium text-gray-800 text-sm">Camera Verification Required</h3>
                                {capturedImage ? (
                                    <div className="text-center relative group">
                                        <img src={capturedImage} alt="Verification snapshot" className="rounded-lg mx-auto max-h-48" />
                                        <button onClick={() => { setCapturedImage(null); }} type="button" className="absolute top-2 right-2 bg-black bg-opacity-50 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <RefreshCw size={16} />
                                        </button>
                                    </div>
                                ) : (
                                    isCameraOpen ? (
                                        <div className="text-center space-y-2">
                                            <video ref={videoRef} autoPlay className="w-full rounded-lg" playsInline />
                                            <button onClick={captureImage} type="button" className="w-full inline-flex items-center justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700">
                                                <Camera size={16} className="mr-2" /> Capture Photo
                                            </button>
                                        </div>
                                    ) : (
                                        <button onClick={startCamera} type="button" className="w-full inline-flex items-center justify-center py-2 px-4 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50">
                                            <Camera size={16} className="mr-2" /> Start Camera
                                        </button>
                                    )
                                )}
                            </div>
                        )}
                        
                        <InputField icon={<Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="text" placeholder="Attendance Code" value={code} onChange={(e) => setCode(e.target.value)} />

                        {message && (
                             <div className={`flex items-start p-3 rounded-md text-sm ${message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                                {message.type === 'error' ? <XCircle className="h-5 w-5 mr-2 flex-shrink-0 mt-0.5" /> : <CheckCircle className="h-5 w-5 mr-2 flex-shrink-0 mt-0.5" />}
                                <span>{message.text}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading || (adminSettings?.cameraVerification && !capturedImage)}
                            className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-transform transform hover:scale-105 disabled:bg-indigo-400 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Submitting...' : 'Check In'}
                            {!loading && <ArrowRight className="ml-2 h-5 w-5" />}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default MemberCheckInPage;