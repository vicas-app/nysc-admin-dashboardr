// FIX: Import React to resolve the 'React.ReactElement' type.
import React from 'react';

export interface Settings {
    emailNotifications: boolean;
    cameraVerification: boolean;
    manualCodeEntry: boolean;
    signOutFeature: boolean;
    showLogoutButton: boolean;
    reportFormat: 'PDF' | 'CSV' | 'Excel';
}

export const initialSettings: Settings = {
    emailNotifications: true,
    cameraVerification: false,
    manualCodeEntry: true,
    signOutFeature: true,
    showLogoutButton: true,
    reportFormat: 'PDF',
};

export interface User {
  id: string;
  name: string; // Will be a combination of firstName and lastName
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  cdsName: string;
  settings?: Settings;
}

export interface StatCardData {
    title: string;
    value: string;
    change: string;
    changeType: 'increase' | 'decrease';
    icon: React.ReactElement;
}

export interface AttendanceRecord {
    id: string;
    name: string;
    date: string;
    status: 'Present' | 'Absent' | 'Late';
    location?: string;
    batch?: string;
    imageUrl?: string;
    checkInTime: number;
}

export interface PaymentRecord {
    invoiceId: string;
    memberName: string;
    date: string;
    amount: number;
    status: 'Paid' | 'Pending' | 'Overdue';
}

export interface LiveAttendee {
    id: string;
    name: string;
    imageUrl?: string;
    checkInTime: string;
}