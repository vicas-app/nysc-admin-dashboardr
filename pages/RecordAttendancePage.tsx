import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Power, QrCode, Clock, PowerOff, List, MapPin, Timer, UserPlus, User as UserIcon } from 'lucide-react';
import type { LiveAttendee } from '../types';
import { useAuth } from '../App';
import { database } from '../firebase';

declare const firebase: any; // Firebase is loaded globally

const RecordAttendancePage: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [isAttendanceActive, setIsAttendanceActive] = useState(false);
    const [attendanceCode, setAttendanceCode] = useState<string | null>(null);
    const [liveAttendees, setLiveAttendees] = useState<LiveAttendee[]>([]);
    const [timer, setTimer] = useState(0);

    const [maxDistance, setMaxDistance] = useState('500');
    const [sessionDuration, setSessionDuration] = useState('15');
    const [adminLocation, setAdminLocation] = useState<{ lat: number; lon: number } | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [manualIdInput, setManualIdInput] = useState('');

    const codeIntervalRef = useRef<number | null>(null);
    const timerIntervalRef = useRef<number | null>(null);
    
    const secondDbUrl = 'https://vicasbase-bc076-default-rtdb.firebaseio.com';

    const getTodayDateString = () => new Date().toISOString().split('T')[0];

    const generateCode = async () => {
        const newCode = Math.floor(100000 + Math.random() * 900000).toString();
        setAttendanceCode(newCode);
        if (user) {
            try {
                await fetch(`${secondDbUrl}/sessions/${user.id}/code.json`, {
                    method: 'PUT',
                    body: JSON.stringify(newCode),
                    headers: { 'Content-Type': 'application/json' },
                });
            } catch (error) {
                console.error("Failed to update session code:", error);
            }
        }
    };
    
    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = (seconds % 60).toString().padStart(2, '0');
        return `${mins}:${secs}`;
    };

    const deactivateSessionOnSecondDB = () => {
        if (user) {
            fetch(`${secondDbUrl}/sessions/${user.id}.json`, { method: 'DELETE' })
                .catch(err => console.error("Failed to deactivate session on second DB:", err));
        }
    };

    const handleDeactivate = () => {
        deactivateSessionOnSecondDB();
        setIsAttendanceActive(false);
        setAttendanceCode(null);
        setAdminLocation(null);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        if (codeIntervalRef.current) clearInterval(codeIntervalRef.current);
        navigate('/dashboard');
    };

    const startSession = async (location: { lat: number; lon: number }) => {
        setIsAttendanceActive(true);
        setLiveAttendees([]);
        const durationInSeconds = Number(sessionDuration) * 60;
        setTimer(durationInSeconds);

        if (user) {
            const initialCode = Math.floor(100000 + Math.random() * 900000).toString();
            setAttendanceCode(initialCode);

            const sessionData = {
                isActive: true,
                code: initialCode,
                startTime: new Date().getTime(),
                duration: durationInSeconds,
                location,
                maxDistance: Number(maxDistance),
            };
            
            try {
                await fetch(`${secondDbUrl}/sessions/${user.id}.json`, {
                    method: 'PUT',
                    body: JSON.stringify(sessionData),
                    headers: { 'Content-Type': 'application/json' },
                });
            } catch (err) {
                console.error("Failed to create session on second DB:", err);
                setError("Failed to create session. Please check your network connection.");
                setIsAttendanceActive(false);
                return;
            }


            codeIntervalRef.current = window.setInterval(generateCode, 120000); // Regenerate code every 2 mins
        }

        timerIntervalRef.current = window.setInterval(() => {
            setTimer(t => {
                if (t <= 1) {
                    handleDeactivate();
                    return 0;
                }
                return t - 1;
            });
        }, 1000);
    };

    const handleActivate = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        if (!maxDistance || !sessionDuration || Number(maxDistance) <= 0 || Number(sessionDuration) <= 0) {
            setError("Please provide valid, positive values for distance and duration.");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                startSession({ lat: position.coords.latitude, lon: position.coords.longitude });
            },
            (geoError) => {
                setError(`Geolocation Error: ${geoError.message}. Please enable location services.`);
            },
            { enableHighAccuracy: true }
        );
    };

    const handleManualAdd = async () => {
        if (!manualIdInput.trim() || !user) return;
        const memberId = manualIdInput.trim().toUpperCase();
        const today = getTodayDateString();
        
        try {
            // Check if member exists in the roster
            const memberRef = database.ref(`members/${user.id}/${memberId}`);
            const memberSnapshot = await memberRef.once('value');

            if (!memberSnapshot.exists()) {
                alert(`Error: Member with ID "${memberId}" not found in the roster. Please add them on the Members page first.`);
                return;
            }

            const memberData = memberSnapshot.val();

            // Check if member is already marked present
            const attendanceRef = database.ref(`attendance/${user.id}/${today}/${memberId}`);
            const attendanceSnapshot = await attendanceRef.once('value');
            if (attendanceSnapshot.exists()) {
                alert(`Member ${memberId} has already been marked present.`);
            } else {
                 await attendanceRef.set({
                    name: memberData.name, // Use the registered name
                    checkInTime: firebase.database.ServerValue.TIMESTAMP,
                    manual: true,
                });

                // Save to second database via HTTP POST
                try {
                    const secondDbUrl = 'https://vicasbase-bc076-default-rtdb.firebaseio.com/settings.json';
                    const attendanceDataForHttp = {
                        name: memberData.name,
                        checkInTime: new Date().toISOString(),
                        manual: true,
                        memberId,
                        adminId: user.id,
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

                alert(`Successfully marked ${memberData.name} as present.`);
            }
        } catch (err) {
            console.error("Failed to add manual entry:", err);
            alert("An error occurred. Could not add member. Please try again.");
        }
        setManualIdInput('');
    };

    useEffect(() => {
        // Real-time listener for new attendees
        if (!isAttendanceActive || !user) return;

        const today = getTodayDateString();
        const attendanceRef = database.ref(`attendance/${user.id}/${today}`);
        
        const listener = attendanceRef.on('child_added', (snapshot) => {
            const attendeeData = snapshot.val();
            const newAttendee: LiveAttendee = {
                id: snapshot.key!,
                name: attendeeData.name,
                checkInTime: new Date(attendeeData.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
            setLiveAttendees(prev => [newAttendee, ...prev.filter(a => a.id !== newAttendee.id)]);
        });

        return () => {
            attendanceRef.off('child_added', listener);
        };
    }, [isAttendanceActive, user]);


    useEffect(() => {
        // Cleanup intervals on component unmount
        return () => {
            if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
            if (codeIntervalRef.current) clearInterval(codeIntervalRef.current);
             if (isAttendanceActive && user) {
                // If user navigates away, end the session
                deactivateSessionOnSecondDB();
            }
        };
    }, [isAttendanceActive, user]);

    if (!isAttendanceActive) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="text-center p-8 bg-white rounded-xl shadow-md max-w-lg mx-auto w-full">
                    <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-indigo-100">
                        <Power className="h-8 w-8 text-indigo-600" />
                    </div>
                    <h2 className="mt-6 text-2xl font-bold text-gray-800">New Attendance Session</h2>
                    <p className="mt-2 text-gray-600">
                        Configure and activate a new live attendance session.
                    </p>
                    <form onSubmit={handleActivate} className="space-y-6 mt-8">
                        <div>
                            <label htmlFor="duration" className="block text-sm font-medium text-gray-700 text-left mb-1">Session Duration (minutes)</label>
                            <div className="relative">
                                <Timer className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                <input id="duration" type="number" value={sessionDuration} onChange={e => setSessionDuration(e.target.value)} className="w-full pl-10 pr-3 py-3 bg-gray-50 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="e.g., 15"/>
                            </div>
                        </div>
                         <div>
                            <label htmlFor="distance" className="block text-sm font-medium text-gray-700 text-left mb-1">Max Check-in Distance (meters)</label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                <input id="distance" type="number" value={maxDistance} onChange={e => setMaxDistance(e.target.value)} className="w-full pl-10 pr-3 py-3 bg-gray-50 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="e.g., 500"/>
                            </div>
                        </div>
                        {error && <p className="text-sm text-red-600">{error}</p>}
                        <button type="submit" className="w-full inline-flex items-center justify-center py-3 px-8 border border-transparent shadow-sm text-lg font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-transform transform hover:scale-105">
                            <Power className="mr-3 h-6 w-6" />
                            Activate Session
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1 bg-white p-6 rounded-xl shadow-md flex flex-col text-center">
                    <h3 className="text-lg font-semibold text-gray-800">Live Session Active</h3>
                    <p className="text-sm text-gray-500 mt-4">Use code for check-in (refreshes every 2 mins):</p>
                    <p className="my-2 text-4xl font-bold tracking-widest text-indigo-600 bg-indigo-50 px-4 py-2 rounded-lg">
                        {attendanceCode}
                    </p>
                    
                    <div className="w-full pt-4 border-t mt-4">
                        <h4 className="font-semibold text-gray-800 mb-2">Manual Entry</h4>
                        <div className="flex gap-2">
                            <input type="text" value={manualIdInput} onChange={e => setManualIdInput(e.target.value)} placeholder="Enter Member ID" className="flex-grow w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"/>
                            <button onClick={handleManualAdd} className="inline-flex items-center justify-center p-3 border border-transparent shadow-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500">
                                <UserPlus size={20} />
                            </button>
                        </div>
                    </div>

                    <div className="flex-grow"></div>

                    <div className="flex items-center justify-center text-lg text-gray-600 mt-6">
                        <Clock className="h-5 w-5 mr-2" />
                        <span>Time Remaining: {formatTime(timer)}</span>
                    </div>
                     <button onClick={handleDeactivate} className="mt-4 w-full inline-flex items-center justify-center py-2 px-4 border border-transparent shadow-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500">
                        <PowerOff className="mr-2 h-5 w-5" />
                        Deactivate
                    </button>
                </div>
                <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-md flex flex-col">
                     <h3 className="text-xl font-semibold text-gray-900 mb-4">Live Check-ins ({liveAttendees.length})</h3>
                     <div className="overflow-y-auto flex-grow min-h-[450px] pr-2">
                        {liveAttendees.length > 0 ? (
                            <ul className="space-y-3">
                                {liveAttendees.map((attendee) => (
                                    <li key={attendee.id} className="flex items-center p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                                        <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center mr-4">
                                            <UserIcon className="h-6 w-6 text-gray-500" />
                                        </div>
                                        <div className="flex-grow">
                                            <p className="font-medium text-gray-800">{attendee.name}</p>
                                            <p className="text-sm text-gray-500">{attendee.id}</p>
                                        </div>
                                        <span className="text-sm text-gray-500">{attendee.checkInTime}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-center text-gray-500">
                                <QrCode className="h-12 w-12 mb-4" />
                                <p>Waiting for the first check-in...</p>
                            </div>
                        )}
                     </div>
                </div>
            </div>

            <Link 
                to="/log-viewer"
                className="fixed bottom-8 left-8 bg-gray-800 text-white p-4 rounded-full shadow-lg hover:bg-gray-900 transition-transform transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-700 z-20"
                aria-label="View Attendance Log"
            >
                <List size={28} />
            </Link>
        </>
    );
};

export default RecordAttendancePage;