import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { StatCardData } from '../types';
import { useAuth } from '../App';
import { database } from '../firebase';
import { Users, UserCheck, UserX, Plus, Share2, Copy, X, Link2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

// --- Helper Components defined in the same file ---

const StatCard: React.FC<StatCardData> = ({ title, value, change, changeType, icon }) => {
    const isIncrease = changeType === 'increase';
    return (
        <div className="bg-white p-6 rounded-xl shadow-md flex items-start justify-between transition-transform transform hover:-translate-y-1">
            <div>
                <p className="text-sm font-medium text-gray-500 uppercase">{title}</p>
                <p className="mt-1 text-3xl font-bold text-gray-900">{value}</p>
                <p className={`mt-2 text-xs flex items-center ${isIncrease ? 'text-green-500' : 'text-red-500'}`}>
                    {change}
                </p>
            </div>
            <div className="bg-indigo-100 p-3 rounded-full">
                {React.cloneElement(icon, { className: 'h-6 w-6 text-indigo-600' })}
            </div>
        </div>
    );
};

const AttendanceChart: React.FC<{data: any[]}> = ({ data }) => {
    return (
        <div className="bg-white p-6 rounded-xl shadow-md mt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Weekly Attendance</h3>
            <div style={{ width: '100%', height: 300 }}>
                {data.length > 0 ? (
                    <ResponsiveContainer>
                        <BarChart data={data}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)" />
                            <XAxis dataKey="name" tick={{ fill: '#6b7280' }} axisLine={{ stroke: '#d1d5db' }} />
                            <YAxis tick={{ fill: '#6b7280' }} axisLine={{ stroke: '#d1d5db' }}/>
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: '#ffffff',
                                    borderColor: '#e5e7eb',
                                    color: '#1f2937',
                                    borderRadius: '0.5rem'
                                }}
                                cursor={{ fill: 'rgba(79, 70, 229, 0.1)' }}
                            />
                            <Legend wrapperStyle={{ color: '#6b7280' }}/>
                            <Bar dataKey="Present" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="Absent" fill="#ef4444" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="flex items-center justify-center h-full text-gray-500">
                        <p>No attendance data for the last 7 days.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

// --- Main Page Component ---

const DashboardPage: React.FC = () => {
    const { user } = useAuth();
    const [stats, setStats] = useState<StatCardData[]>([
        { title: 'Total Members', value: '-', change: '', changeType: 'increase', icon: <Users /> },
        { title: 'Present Today', value: '-', change: '', changeType: 'increase', icon: <UserCheck /> },
        { title: 'Absent Today', value: '-', change: '', changeType: 'decrease', icon: <UserX /> },
    ]);
    const [chartData, setChartData] = useState<any[]>([]);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const [checkinUrl, setCheckinUrl] = useState('');
    const [totalMembers, setTotalMembers] = useState(0);
    const [isGeneratingLink, setIsGeneratingLink] = useState(false);

    useEffect(() => {
        if (!user) return;
    
        const fetchLink = async () => {
            try {
                const linkRef = database.ref(`users/${user.id}/link`);
                const snapshot = await linkRef.once('value');
                const savedLink = snapshot.val();
                if (savedLink) setCheckinUrl(savedLink);
            } catch (error) {
                console.error("Failed to fetch check-in link:", error);
            }
        };
        fetchLink();
    
        // Listener for total members from roster
        const membersRef = database.ref(`members/${user.id}`);
        const membersListener = membersRef.on('value', snapshot => {
            const totalMembersCount = snapshot.numChildren();
            setTotalMembers(totalMembersCount);
            setStats(prev => prev.map(s => 
                s.title === 'Total Members' ? { ...s, value: totalMembersCount.toString() } : s
            ));
        });

        // Listener for all attendance data
        const attendanceRef = database.ref(`attendance/${user.id}`);
        const attendanceListener = attendanceRef.on('value', snapshot => {
            const allAttendance = snapshot.val() || {};
            
            // Use a function form of setState to get the latest totalMembers
            setTotalMembers(currentTotalMembers => {
                // Update chart data for the last 7 days
                const last7Days = Array.from({ length: 7 }, (_, i) => {
                    const d = new Date();
                    d.setDate(d.getDate() - i);
                    return d.toISOString().split('T')[0];
                }).reverse();

                const newChartData = last7Days.map(date => {
                    const dailyRecords = allAttendance[date] || {};
                    const presentCount = Object.keys(dailyRecords).length;
                    const absentCount = Math.max(0, currentTotalMembers - presentCount);
                    return {
                        name: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
                        Present: presentCount,
                        Absent: absentCount,
                    };
                });
                setChartData(newChartData);

                // Update today's stats
                const today = new Date().toISOString().split('T')[0];
                const presentToday = allAttendance[today] ? Object.keys(allAttendance[today]).length : 0;
                const absentToday = Math.max(0, currentTotalMembers - presentToday);
                
                setStats(prevStats => prevStats.map(stat => {
                    if (stat.title === 'Present Today') return { ...stat, value: presentToday.toString() };
                    if (stat.title === 'Absent Today') return { ...stat, value: absentToday.toString() };
                    return stat;
                }));

                return currentTotalMembers; // Return unchanged value, as this is just for reading state
            });
        });
    
        return () => {
            membersRef.off('value', membersListener);
            attendanceRef.off('value', attendanceListener);
        };
    }, [user]);

    const handleCopy = () => {
        if (!checkinUrl) return;
        navigator.clipboard.writeText(checkinUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleGenerateAndSaveLink = async () => {
        if (!user) {
            alert("You must be logged in to generate a link.");
            return;
        }

        setIsGeneratingLink(true);
        const baseUrl = window.location.origin + window.location.pathname.replace('index.html', '');
        const newUrl = `${baseUrl}#/member/check-in/${user.id}`;
        
        try {
            await database.ref(`users/${user.id}/link`).set(newUrl);
            setCheckinUrl(newUrl);
            alert("Attendance link generated and saved successfully!");
        } catch (error) {
            console.error("Failed to save link:", error);
            alert("An error occurred while saving the link. Please try again.");
        } finally {
            setIsGeneratingLink(false);
        }
    };


    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {stats.map(stat => (
                    <StatCard key={stat.title} {...stat} />
                ))}
            </div>
            
            <AttendanceChart data={chartData} />

            <div className="bg-white p-6 rounded-xl shadow-md">
                 <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
                 <div className="flex flex-wrap gap-4">
                     <button 
                        onClick={handleGenerateAndSaveLink}
                        disabled={isGeneratingLink}
                        className="flex items-center px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition disabled:bg-gray-300 disabled:cursor-wait"
                    >
                        <Link2 size={16} className="mr-2" />
                        {isGeneratingLink ? 'Generating...' : 'Generate & Save Link'}
                    </button>
                     <button 
                        onClick={() => setIsModalOpen(true)}
                        disabled={!checkinUrl}
                        className="flex items-center px-4 py-2 bg-indigo-100 text-indigo-800 rounded-lg hover:bg-indigo-200 transition disabled:bg-indigo-50 disabled:text-indigo-400 disabled:cursor-not-allowed"
                    >
                        <Share2 size={16} className="mr-2" />
                        Share Check-in Link
                    </button>
                 </div>
            </div>

            {/* Floating Action Button */}
            <Link 
                to="/record-attendance"
                className="fixed bottom-8 right-8 bg-indigo-600 text-white p-4 rounded-full shadow-lg hover:bg-indigo-700 transition-transform transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 z-20"
                aria-label="Record New Attendance"
            >
                <Plus size={28} />
            </Link>

            {/* Share Link Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 transition-opacity duration-300" role="dialog" aria-modal="true" aria-labelledby="modal-title">
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md relative transform transition-all duration-300 scale-95 opacity-0 animate-scale-in">
                        <button onClick={() => setIsModalOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors" aria-label="Close">
                            <X size={24} />
                        </button>
                        <h3 id="modal-title" className="text-lg font-semibold text-gray-900 mb-2">Share Attendance Link</h3>
                        <p className="text-sm text-gray-600 mb-4">Share this link with corps members for them to check-in.</p>
                        <div className="flex items-center space-x-2">
                            <input 
                                type="text" 
                                readOnly 
                                value={checkinUrl} 
                                className="flex-grow w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md shadow-sm text-sm text-gray-800"
                                aria-label="Attendance Link"
                            />
                            <button 
                                onClick={handleCopy}
                                className="flex items-center justify-center px-4 py-2 w-28 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
                            >
                                <Copy size={16} className={`mr-2 transition-opacity ${copied ? 'opacity-0' : 'opacity-100'}`} />
                                <span>{copied ? 'Copied!' : 'Copy'}</span>
                            </button>
                        </div>
                    </div>
                    {/* Simple keyframe animation for modal */}
                    <style>{`
                        @keyframes scale-in {
                            from { transform: scale(0.95); opacity: 0; }
                            to { transform: scale(1); opacity: 1; }
                        }
                        .animate-scale-in {
                            animation: scale-in 0.2s ease-out forwards;
                        }
                    `}</style>
                </div>
            )}
        </div>
    );
};

export default DashboardPage;