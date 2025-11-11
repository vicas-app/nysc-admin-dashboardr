import React, { useState, useMemo, useEffect } from 'react';
import type { AttendanceRecord } from '../types';
import { Calendar, Download, List, User as UserIcon, AlertTriangle } from 'lucide-react';

const exportToCsv = (filename: string, rows: (string | number | undefined)[][], headers: string[]) => {
    // Sanitize data for CSV
    const escapeCsvCell = (cell: any) => {
        if (cell === undefined || cell === null) {
            return '';
        }
        const str = String(cell);
        // If the string contains a comma, double quote, or newline, wrap it in double quotes.
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            // Also, escape any existing double quotes by doubling them up.
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const csvContent = [
        headers.join(','),
        ...rows.map(row => row.map(escapeCsvCell).join(','))
    ].join('\r\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};


const LogViewerPage: React.FC = () => {
    const [recordsByDate, setRecordsByDate] = useState<{ [date: string]: AttendanceRecord[] }>({});
    const [selectedDate, setSelectedDate] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const secondDbUrl = 'https://vicasbase-bc076-default-rtdb.firebaseio.com/attendances.json';

    useEffect(() => {
        const fetchAttendanceData = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(secondDbUrl);
                if (!response.ok) {
                    throw new Error('Failed to fetch attendance data. Please check the database URL and permissions.');
                }
                const data = await response.json();
                
                if (!data) {
                    setRecordsByDate({});
                    setIsLoading(false);
                    return;
                }

                const groupedRecords: { [date: string]: AttendanceRecord[] } = {};
                
                Object.entries(data).forEach(([key, recordData]: [string, any]) => {
                    if (!recordData || typeof recordData !== 'object' || !recordData.timestamp) return;

                    const date = new Date(recordData.timestamp).toISOString().split('T')[0];
                    const record: AttendanceRecord = {
                        id: recordData.stateCode || key, 
                        name: recordData.fullName,
                        date: date,
                        checkInTime: new Date(recordData.timestamp).getTime(),
                        status: 'Present' as 'Present',
                        imageUrl: recordData.attendancePhoto || recordData.profilePic,
                        batch: recordData.batch,
                    };
                    
                    if (!groupedRecords[date]) {
                        groupedRecords[date] = [];
                    }
                    groupedRecords[date].push(record);
                });

                // Sort records within each date group
                for (const date in groupedRecords) {
                    groupedRecords[date].sort((a, b) => b.checkInTime - a.checkInTime);
                }

                setRecordsByDate(groupedRecords);

                const availableDates = Object.keys(groupedRecords).sort((a, b) => b.localeCompare(a));
                if (availableDates.length > 0 && (!selectedDate || !groupedRecords[selectedDate])) {
                    setSelectedDate(availableDates[0]);
                } else if (availableDates.length === 0) {
                    setSelectedDate('');
                }

            } catch (err: any) {
                setError(err.message || 'An unexpected error occurred while fetching data.');
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };

        fetchAttendanceData();
    }, []);


    const availableLogDates = useMemo(() => {
        return Object.keys(recordsByDate).sort((a, b) => b.localeCompare(a));
    }, [recordsByDate]);
    
    const filteredRecords = useMemo(() => {
        return recordsByDate[selectedDate] || [];
    }, [selectedDate, recordsByDate]);

    const handleExportDaily = () => {
        if (filteredRecords.length === 0) return;
        const headers = ['Member ID', 'Member Name', 'Check-in Time', 'Batch', 'Verification Image URL'];
        const rows = filteredRecords.map(r => [
            r.id,
            r.name,
            new Date(r.checkInTime).toLocaleString(),
            r.batch,
            r.imageUrl || 'N/A'
        ]);
        exportToCsv(`attendance_log_${selectedDate}.csv`, rows, headers);
    };

    const handleExportFull = () => {
        const allRecords = Object.values(recordsByDate).flat().sort((a: AttendanceRecord, b: AttendanceRecord) => b.checkInTime - a.checkInTime);
        if (allRecords.length === 0) return;
        const headers = ['Date', 'Member ID', 'Member Name', 'Check-in Time', 'Batch', 'Verification Image URL'];
        const rows = allRecords.map((r: AttendanceRecord) => [
            r.date,
            r.id,
            r.name,
            new Date(r.checkInTime).toLocaleString(),
            r.batch,
            r.imageUrl || 'N/A'
        ]);
        exportToCsv('full_attendance_history.csv', rows, headers);
    };

    const renderTableBody = () => {
        if (isLoading) {
            return (
                <tr>
                    <td colSpan={3} className="text-center py-10 text-gray-500">
                        <div className="flex flex-col items-center justify-center">
                             <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-4"></div>
                            <p>Loading attendance logs...</p>
                        </div>
                    </td>
                </tr>
            );
        }

        if (error) {
             return (
                <tr>
                    <td colSpan={3} className="text-center py-10 text-red-600 bg-red-50">
                        <div className="flex flex-col items-center justify-center">
                            <AlertTriangle size={40} className="mb-2"/>
                            <p className="font-semibold">Failed to load data</p>
                            <p className="text-sm">{error}</p>
                        </div>
                    </td>
                </tr>
            );
        }

        if (filteredRecords.length === 0) {
            return (
                <tr>
                    <td colSpan={3} className="text-center py-16 text-gray-500">
                         <div className="flex flex-col items-center justify-center">
                            <div className="relative mb-2">
                                <div className="w-12 h-1 bg-indigo-500/30 rounded-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-[ping_2s_cubic-bezier(0,0,0.2,1)_infinite]"></div>
                                <List size={40} className="text-gray-400"/>
                            </div>
                            <p className="mt-2 font-medium">{availableLogDates.length > 0 ? `No records found for ${selectedDate}.` : 'No attendance data recorded yet.'}</p>
                        </div>
                    </td>
                </tr>
            );
        }

        return filteredRecords.map((record) => (
            <tr key={`${record.id}-${record.checkInTime}`} className="bg-white border-b hover:bg-gray-50">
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
                <td className="px-6 py-4">{new Date(record.checkInTime).toLocaleTimeString()}</td>
                <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800`}>
                        {record.status}
                    </span>
                </td>
            </tr>
        ));
    };

    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-md">
                <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                    <h3 className="text-xl font-semibold text-gray-900">Daily Present Members Log</h3>
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
                            <select
                                value={selectedDate}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="pl-10 pr-4 py-2 border rounded-lg bg-gray-50 text-gray-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none appearance-none"
                                aria-label="Select a date with logs"
                                disabled={availableLogDates.length === 0}
                            >
                                {availableLogDates.length > 0 ? (
                                    availableLogDates.map(date => (
                                        <option key={date} value={date}>{date}</option>
                                    ))
                                ) : (
                                    <option>No logs available</option>
                                )}
                            </select>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap gap-4 mb-6">
                    <button
                        onClick={handleExportDaily}
                        disabled={filteredRecords.length === 0}
                        className="flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition disabled:bg-indigo-300 disabled:cursor-not-allowed"
                    >
                        <Download size={16} className="mr-2" />
                        Export Daily Log
                    </button>
                    <button
                        onClick={handleExportFull}
                        disabled={Object.keys(recordsByDate).length === 0}
                        className="flex items-center px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                        <Download size={16} className="mr-2" />
                        Export Full History
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Member</th>
                                <th scope="col" className="px-6 py-3">Check-in Time</th>
                                <th scope="col" className="px-6 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {renderTableBody()}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default LogViewerPage;