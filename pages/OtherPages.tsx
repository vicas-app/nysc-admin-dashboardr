import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { database } from '../firebase';
import { initialSettings } from '../types';
import { User as UserIcon, CreditCard, Save } from 'lucide-react';

// --- Payment Page ---
export const PaymentPage: React.FC = () => {
    return (
        <div className="flex items-center justify-center h-full">
            <div className="text-center p-8 bg-white rounded-xl shadow-md max-w-lg mx-auto w-full">
                <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-indigo-100">
                    <CreditCard className="h-8 w-8 text-indigo-600" />
                </div>
                <h2 className="mt-6 text-2xl font-bold text-gray-800">Payments & Subscriptions</h2>
                <p className="mt-4 text-2xl font-semibold text-indigo-600 animate-pulse">
                    Coming Soon!
                </p>
                <p className="mt-2 text-gray-600">
                    We are working hard to bring you a seamless payment and subscription management experience. Stay tuned!
                </p>
            </div>
        </div>
    );
};


// --- Profile Page ---

export const ProfilePage: React.FC = () => {
    const { user, setUser } = useAuth();
    const [firstName, setFirstName] = useState(user?.firstName || '');
    const [lastName, setLastName] = useState(user?.lastName || '');
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

    const handleSaveChanges = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        
        setIsSaving(true);
        setMessage(null);

        try {
            const updatedProfile = {
                firstName,
                lastName,
            };
            await database.ref(`users/${user.id}`).update(updatedProfile);
            
            const updatedUser = {
                ...user,
                ...updatedProfile,
                name: `${firstName} ${lastName}`
            };
            setUser(updatedUser);

            setMessage({ type: 'success', text: 'Profile updated successfully!' });

        } catch (error: any) {
            setMessage({ type: 'error', text: error.message || 'Failed to update profile.' });
        } finally {
            setIsSaving(false);
        }
    };
    
    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-md">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">Admin Profile</h3>
                <div className="flex items-center space-x-6">
                    <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center">
                        <UserIcon className="h-12 w-12 text-gray-500" />
                    </div>
                    <div>
                        <h4 className="text-2xl font-bold text-gray-800">{user?.name}</h4>
                        <p className="text-gray-500">{user?.email}</p>
                        <p className="mt-1 text-sm text-green-500">Active</p>
                    </div>
                </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-md">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">Update Information</h3>
                <form className="space-y-4" onSubmit={handleSaveChanges}>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700">First Name</label>
                            <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-gray-900"/>
                        </div>
                         <div>
                            <label className="block text-sm font-medium text-gray-700">Last Name</label>
                            <input type="text" value={lastName} onChange={e => setLastName(e.target.value)} className="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm text-gray-900"/>
                        </div>
                    </div>
                     <div>
                        <label className="block text-sm font-medium text-gray-700">Email Address</label>
                        <input type="email" defaultValue={user?.email} disabled className="mt-1 block w-full px-3 py-2 bg-gray-100 border border-gray-300 rounded-md shadow-sm sm:text-sm text-gray-500 cursor-not-allowed"/>
                    </div>
                    {message && (
                        <p className={`text-sm ${message.type === 'success' ? 'text-green-600' : 'text-red-600'}`}>
                            {message.text}
                        </p>
                    )}
                    <div className="text-right">
                         <button type="submit" disabled={isSaving} className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400 disabled:cursor-wait">
                            {isSaving ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


// --- Settings Page ---

const SettingRow: React.FC<{title: string, description: string, children: React.ReactNode}> = ({title, description, children}) => (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between py-4 border-b">
        <div>
            <h4 className="text-md font-semibold text-gray-800">{title}</h4>
            <p className="text-sm text-gray-500 mt-1">{description}</p>
        </div>
        <div className="mt-3 sm:mt-0">
            {children}
        </div>
    </div>
);

export const SettingsPage: React.FC = () => {
    const { user } = useAuth();
    const [settings, setSettings] = useState(initialSettings);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (!user) {
            setIsLoading(false);
            return;
        }
        
        setIsLoading(true);
        const settingsRef = database.ref(`users/${user.id}/settings`);
        
        const listener = settingsRef.on('value', snapshot => {
            const savedSettings = snapshot.val();
            
            if (snapshot.exists()) {
                // If settings exist, merge them with defaults to handle any new keys.
                setSettings({ ...initialSettings, ...savedSettings });
            } else {
                // No settings found, so write the defaults. The listener will be
                // re-triggered by this write, which will then update the state.
                settingsRef.set(initialSettings);
            }
            setIsLoading(false);
        });

        // Detach the listener when the component unmounts or the user changes.
        return () => settingsRef.off('value', listener);
    }, [user]);
    
    const handleSettingChange = (key: keyof typeof initialSettings, value: any) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    const handleSaveSettings = async () => {
        if (!user) return;
        setIsSaving(true);
        setMessage('');
        try {
            await database.ref(`users/${user.id}/settings`).set(settings);
            setMessage('Settings saved successfully!');
            setTimeout(() => setMessage(''), 3000);
        } catch (error) {
            setMessage('Failed to save settings.');
        } finally {
            setIsSaving(false);
        }
    };
    
    if (isLoading) {
        return <div className="text-center p-8">Loading settings...</div>
    }

    return (
        <div className="max-w-4xl mx-auto bg-white p-6 rounded-xl shadow-md">
            <h3 className="text-xl font-semibold text-gray-900 mb-2">Application Settings</h3>
            <p className="text-sm text-gray-500 mb-4">Manage your dashboard preferences and settings.</p>

            <div className="divide-y">
                <SettingRow title="Email Notifications" description="Receive email summaries and alerts.">
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={settings.emailNotifications} onChange={e => handleSettingChange('emailNotifications', e.target.checked)} className="sr-only peer"/>
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                </SettingRow>

                <SettingRow title="Enable Camera Verification" description="Require a photo snapshot for attendance verification.">
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={settings.cameraVerification} onChange={e => handleSettingChange('cameraVerification', e.target.checked)} className="sr-only peer" />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                </SettingRow>

                 <SettingRow title="Enable Manual Code Entry" description="Allow members to manually enter the attendance code.">
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={settings.manualCodeEntry} onChange={e => handleSettingChange('manualCodeEntry', e.target.checked)} className="sr-only peer" />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                </SettingRow>

                <SettingRow title="Enable Sign-Out Feature" description="Allow members to sign out after signing in.">
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={settings.signOutFeature} onChange={e => handleSettingChange('signOutFeature', e.target.checked)} className="sr-only peer" />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                </SettingRow>

                <SettingRow title="Show Logout Button" description="Display the logout button in the sidebar.">
                    <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" checked={settings.showLogoutButton} onChange={e => handleSettingChange('showLogoutButton', e.target.checked)} className="sr-only peer" />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-indigo-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                    </label>
                </SettingRow>

                 <SettingRow title="Default Report Format" description="Choose the default format for exported reports.">
                    <select value={settings.reportFormat} onChange={e => handleSettingChange('reportFormat', e.target.value)} className="px-3 py-2 bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 text-sm text-gray-700">
                        <option>PDF</option>
                        <option>CSV</option>
                        <option>Excel</option>
                    </select>
                </SettingRow>
            </div>
             <div className="text-right mt-6 flex items-center justify-end">
                 {message && <p className="text-sm text-green-600 mr-4">{message}</p>}
                 <button onClick={handleSaveSettings} disabled={isSaving} className="inline-flex items-center justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-indigo-400 disabled:cursor-wait">
                    <Save size={16} className="mr-2" />
                    {isSaving ? 'Saving...' : 'Save Settings'}
                </button>
            </div>
        </div>
    );
};