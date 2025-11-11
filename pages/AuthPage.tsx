import React, { useState } from 'react';
import { auth, database } from '../firebase';
import { initialSettings } from '../types';
import { User, Lock, Mail, ArrowRight, Briefcase, Phone, Users } from 'lucide-react';

const InputField: React.FC<{icon: React.ReactNode, type: string, placeholder: string, value: string, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void}> = 
({icon, type, placeholder, value, onChange}) => (
    <div className="relative">
        {icon}
        <input
            type={type}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
            className="w-full pl-10 pr-3 py-3 bg-gray-50 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
        />
    </div>
);

const AuthPage: React.FC = () => {
    const [isLoginView, setIsLoginView] = useState(true);
    
    // State for signup form
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [cdsName, setCdsName] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    // Shared state
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        if (isLoginView) {
            if (!email || !password) {
                setError('All fields are required.');
                setLoading(false);
                return;
            }
            try {
                await auth.signInWithEmailAndPassword(email, password);
                // On success, onAuthStateChanged in App.tsx will handle the redirect.
            } catch (err: any) {
                setError(err.message || 'Failed to sign in. Please check your credentials.');
            }
        } else {
            // Signup validation
            if (!firstName || !lastName || !email || !phoneNumber || !cdsName || !password || !confirmPassword) {
                setError('All fields are required.');
                setLoading(false);
                return;
            }
            if (password !== confirmPassword) {
                setError('Passwords do not match.');
                setLoading(false);
                return;
            }
            try {
                const userCredential = await auth.createUserWithEmailAndPassword(email, password);
                const firebaseUser = userCredential.user;
                if (firebaseUser) {
                    // Save additional user info to Realtime Database
                    await database.ref('users/' + firebaseUser.uid).set({
                        firstName,
                        lastName,
                        phoneNumber,
                        cdsName,
                        email: firebaseUser.email, // Storing email for convenience
                        settings: initialSettings
                    });
                }
                 // On success, onAuthStateChanged in App.tsx will handle the redirect.
            } catch (err: any) {
                setError(err.message || 'Failed to create an account.');
            }
        }
        setLoading(false);
    };

    const toggleView = () => {
        setIsLoginView(!isLoginView);
        setError('');
        setFirstName('');
        setLastName('');
        setEmail('');
        setPhoneNumber('');
        setCdsName('');
        setPassword('');
        setConfirmPassword('');
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <Briefcase className="mx-auto h-12 w-12 text-indigo-600" />
                    <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
                        NYSC Admin Portal
                    </h2>
                    <p className="mt-2 text-sm text-gray-600">
                        {isLoginView ? 'Sign in to your account' : 'Create a new admin account'}
                    </p>
                </div>
                <div className="bg-white shadow-lg rounded-xl p-8">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {!isLoginView && (
                            <>
                                <div className="flex flex-col sm:flex-row gap-4">
                                    <InputField icon={<User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="text" placeholder="First Name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                                    <InputField icon={<User className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="text" placeholder="Last Name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                                </div>
                            </>
                        )}

                        <InputField icon={<Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
                        
                        {!isLoginView && (
                            <>
                                <InputField icon={<Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="tel" placeholder="Phone Number" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
                                <InputField icon={<Users className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="text" placeholder="CDS Name" value={cdsName} onChange={(e) => setCdsName(e.target.value)} />
                            </>
                        )}
                        
                        <InputField icon={<Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />

                        {!isLoginView && (
                             <InputField icon={<Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />} type="password" placeholder="Confirm Password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                        )}

                        {error && <p className="text-sm text-red-500 text-center">{error}</p>}

                        <button
                            type="submit"
                            disabled={loading}
                            className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-transform transform hover:scale-105 disabled:bg-indigo-400 disabled:cursor-not-allowed"
                        >
                            {loading ? 'Processing...' : (isLoginView ? 'Sign In' : 'Sign Up')}
                            {!loading && <ArrowRight className="ml-2 h-5 w-5" />}
                        </button>
                    </form>
                    <p className="mt-6 text-center text-sm text-gray-600">
                        {isLoginView ? "Don't have an account?" : 'Already have an account?'}
                        <button onClick={toggleView} className="font-medium text-indigo-600 hover:text-indigo-500 ml-1">
                            {isLoginView ? 'Sign Up' : 'Sign In'}
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AuthPage;