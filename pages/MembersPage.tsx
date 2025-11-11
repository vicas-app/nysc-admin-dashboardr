import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { database } from '../firebase';
import { UserPlus, Trash2, Search, Users as UsersIcon } from 'lucide-react';

interface Member {
    id: string;
    name: string;
}

const MembersPage: React.FC = () => {
    const { user } = useAuth();
    const [members, setMembers] = useState<Member[]>([]);
    const [filteredMembers, setFilteredMembers] = useState<Member[]>([]);
    const [newMemberName, setNewMemberName] = useState('');
    const [newMemberId, setNewMemberId] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!user) return;
        const membersRef = database.ref(`members/${user.id}`);
        const listener = membersRef.on('value', snapshot => {
            const data = snapshot.val() || {};
            const loadedMembers: Member[] = Object.entries(data).map(([id, memberData]: [string, any]) => ({
                id,
                name: memberData.name,
            }));
            setMembers(loadedMembers);
            setFilteredMembers(loadedMembers);
            setIsLoading(false);
        });

        return () => membersRef.off('value', listener);
    }, [user]);

    useEffect(() => {
        const results = members.filter(member =>
            member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            member.id.toLowerCase().includes(searchTerm.toLowerCase())
        );
        setFilteredMembers(results);
    }, [searchTerm, members]);

    const handleAddMember = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!newMemberName.trim() || !newMemberId.trim() || !user) {
            setError('Both name and ID are required.');
            return;
        }
        const memberId = newMemberId.trim().toUpperCase();
        try {
            await database.ref(`members/${user.id}/${memberId}`).set({ name: newMemberName.trim() });
            setNewMemberName('');
            setNewMemberId('');
        } catch (err) {
            setError('Failed to add member. Please try again.');
        }
    };

    const handleRemoveMember = async (memberId: string) => {
        if (!user || !window.confirm(`Are you sure you want to remove member ${memberId}?`)) return;
        try {
            await database.ref(`members/${user.id}/${memberId}`).remove();
        } catch (err) {
            alert('Failed to remove member.');
        }
    };
    
    return (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-md">
                <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                    <UserPlus className="mr-3 text-indigo-600" /> Add New Member
                </h3>
                <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-4">
                    <input
                        type="text"
                        placeholder="Full Name"
                        value={newMemberName}
                        onChange={e => setNewMemberName(e.target.value)}
                        className="flex-grow px-3 py-2 bg-gray-50 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <input
                        type="text"
                        placeholder="Member ID (e.g., NYSC/XX/1234)"
                        value={newMemberId}
                        onChange={e => setNewMemberId(e.target.value)}
                        className="flex-grow px-3 py-2 bg-gray-50 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition">
                        Add Member
                    </button>
                </form>
                {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
            </div>

            <div className="bg-white p-6 rounded-xl shadow-md">
                <div className="flex flex-col sm:flex-row justify-between items-center mb-4 gap-4">
                    <h3 className="text-xl font-semibold text-gray-900 flex items-center">
                       <UsersIcon className="mr-3 text-indigo-600" /> Member Roster ({members.length})
                    </h3>
                     <div className="relative w-full sm:w-auto">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input type="text" placeholder="Search members..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border rounded-lg bg-gray-50 w-full sm:w-64 focus:ring-2 focus:ring-indigo-500 focus:outline-none"/>
                    </div>
                </div>
                 <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3">Name</th>
                                <th scope="col" className="px-6 py-3">Member ID</th>
                                <th scope="col" className="px-6 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr><td colSpan={3} className="text-center py-10">Loading members...</td></tr>
                            ) : filteredMembers.length > 0 ? (
                                filteredMembers.map(member => (
                                    <tr key={member.id} className="bg-white border-b hover:bg-gray-50">
                                        <td className="px-6 py-4 font-medium text-gray-900">{member.name}</td>
                                        <td className="px-6 py-4">{member.id}</td>
                                        <td className="px-6 py-4 text-right">
                                            <button onClick={() => handleRemoveMember(member.id)} className="text-red-500 hover:text-red-700">
                                                <Trash2 size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr><td colSpan={3} className="text-center py-10">{searchTerm ? 'No members match search.' : 'No members found. Add one above.'}</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default MembersPage;