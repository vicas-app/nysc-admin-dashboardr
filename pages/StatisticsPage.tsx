import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Search, ClipboardList, BarChart3, TrendingUp, PieChart as PieChartIcon, User as UserIcon } from 'lucide-react';
import { useAuth } from '../App';
import { database } from '../firebase';
import type { AttendanceRecord } from '../types';

const StatisticsPage: React.FC = () => {
    const { user } = useAuth();
    const [allRecords, setAllRecords] = useState<AttendanceRecord[]>([]);
    const [filteredRecords, setFilteredRecords] = useState<AttendanceRecord[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [totalMembers, setTotalMembers] = useState(0);

    useEffect(() => {
        if (!user) return;
        
        const membersRef = database.ref(`members/${user.id}`);
        const membersListener = membersRef.on('value', snapshot => {
            setTotalMembers(snapshot.numChildren());
        });

        const attendanceRef = database.ref(`attendance/${user.id}`);
        const attendanceListener = attendanceRef.on('value', snapshot => {
            const data = snapshot.val() || {};
            const records: AttendanceRecord[] = [];
            Object.entries(data).forEach(([date, dailyRecords]: [string, any]) => {
                Object.entries(dailyRecords).forEach(([memberId, recordData]: [string, any]) => {
                    records.push({
                        id: memberId,
                        name: recordData.name,
                        date: date,
                        checkInTime: recordData.checkInTime,
                        status: 'Present',
                        imageUrl: recordData.imageUrl,
                    });
                });
            });
            records.sort((a, b) => b.checkInTime - a.checkInTime);
            setAllRecords(records);
            setFilteredRecords(records);
        });

        return () => {
            membersRef.off('value', membersListener);
            attendanceRef.off('value', attendanceListener);
        }
    }, [user]);

    useEffect(() => {
        const results = allRecords.filter(record => 
            record.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            record.id.toLowerCase().includes(searchTerm.toLowerCase())
        );
        setFilteredRecords(results);
    }, [searchTerm, allRecords]);


    const attendanceTrendData = useMemo(() => {
        const last30Days = Array.from({ length: 30 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - i);
            return d.toISOString().split('T')[0];
        }).reverse();

        if (totalMembers === 0) return [];

        return last30Days.map(date => {
            const presentCount = allRecords.filter(r => r.date === date).length;
            const percentage = (presentCount / totalMembers) * 100;
            return {
                date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
                attendance: Math.round(percentage),
            };
        });
    }, [allRecords, totalMembers]);

    const statusDistributionData = useMemo(() => {
        const today = new Date().toISOString().split('T')[0];
        const todaysRecords = allRecords.filter(r => r.date === today);
        if (todaysRecords.length === 0) return [];
        return [{ name: 'Present', value: todaysRecords.length }];
    }, [allRecords]);


    const COLORS = ['#4f46e5', '#ef4444', '#f59e0b'];

    const getStatusColor = (status: 'Present' | 'Absent' | 'Late') => {
        return 'bg-green-100 text-green-800'; // Only present status is tracked
    };
    
    const EmptyState: React.FC<{icon: React.ReactNode, message: string}> = ({ icon, message }) => (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500">
            {icon}
            <p className="mt-2 text-sm">{message}</p>
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-md relative">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Attendance Trend (30 Days)</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={attendanceTrendData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(128, 128, 128, 0.2)"/>
                            <XAxis dataKey="date" tick={{ fill: '#6b7280' }} />
                            <YAxis unit="%" tick={{ fill: '#6b7280' }} />
                            <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e5e7eb', borderRadius: '0.5rem' }}/>
                            <Legend />
                            <Line type="monotone" dataKey="attendance" name="Attendance %" stroke="#4f46e5" strokeWidth={2} activeDot={{ r: 8 }} />
                        </LineChart>
                    </ResponsiveContainer>
                    {attendanceTrendData.length === 0 && <EmptyState icon={<TrendingUp size={40}/>} message="No trend data available."/>}
                </div>
                <div className="bg-white p-6 rounded-xl shadow-md relative">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Status Distribution (Today)</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <PieChart>
                            <Pie data={statusDistributionData} cx="50%" cy="50%" labelLine={false} outerRadius={100} fill="#8884d8" dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                                {statusDistributionData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e5e7eb', borderRadius: '0.5rem' }}/>
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                     {statusDistributionData.length === 0 && <EmptyState icon={<PieChartIcon size={40}/>} message="No status data for today."/>}
                </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-md">
                <div className="flex flex-col sm:flex-row justify-between items-center mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Detailed Attendance Log</h3>
                    <div className="relative mt-4 sm:mt-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input type="text" placeholder="Search by name or ID..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border rounded-lg bg-gray-50 w-full sm:w-64 focus:ring-2 focus:ring-indigo-500 focus:outline-none"/>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Member</th>
                                <th scope="col" className="px-6 py-3">Date</th>
                                <th scope="col" className="px-6 py-3">Check-in Time</th>
                                <th scope="col" className="px-6 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredRecords.length > 0 ? (
                                filteredRecords.map((record) => (
                                    <tr key={record.id + record.date} className="bg-white border-b hover:bg-gray-50">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center">
                                                {record.imageUrl ? (
                                                    <img src={record.imageUrl} alt={record.name} className="w-10 h-10 rounded-full object-cover mr-3" />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center mr-3">
                                                        <UserIcon className="h-5 w-5 text-gray-500" />
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="font-medium text-gray-900">{record.name}</div>
                                                    <div className="text-xs text-gray-500">{record.id}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">{record.date}</td>
                                        <td className="px-6 py-4">{new Date(record.checkInTime).toLocaleTimeString()}</td>
                                        <td className="px-6 py-4">
                                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(record.status)}`}>
                                                {record.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={4} className="text-center py-10 text-gray-500">
                                        <div className="flex flex-col items-center justify-center">
                                            <BarChart3 size={40} className="mb-2"/>
                                            <p>{allRecords.length > 0 ? "No records match your search." : "No attendance records found."}</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            <Link 
                to="/log-viewer"
                className="fixed bottom-8 right-8 bg-indigo-600 text-white p-4 rounded-full shadow-lg hover:bg-indigo-700 transition-transform transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 z-20"
                aria-label="View Daily Logs"
            >
                <ClipboardList size={28} />
            </Link>
        </div>
    );
};

export default StatisticsPage;