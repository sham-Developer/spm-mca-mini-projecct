import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  Calendar, 
  User, 
  Menu, 
  X, 
  Mail, 
  Phone, 
  Briefcase, 
  Shield, 
  MapPin, 
  Building, 
  LogOut, 
  Edit3, 
  Check, 
  Copy, 
  FileText, 
  Lock,
  Clock,
  LogIn,
  Sun,
  Sunset,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  FolderKanban,
  CheckSquare,
  FileCheck,
  ArrowLeft
} from './Iconify';
import API_URL from '../config';
import { useUI } from './UIProvider';

export default function Header({ user, title, onMenuClick, onLogout, onUserUpdate }) {
  const { showToast } = useUI();
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const [notifications, setNotifications] = useState([]);
  const [selectedNotif, setSelectedNotif] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  // Profile Popup State
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState(user);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editFullName, setEditFullName] = useState(user?.full_name || '');
  const [editPhone, setEditPhone] = useState(user?.phone || '');
  const [editAddress, setEditAddress] = useState(user?.address || '');
  const [editPassword, setEditPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Attendance In/Out State
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [attLoading, setAttLoading] = useState(false);
  const [isAttModalOpen, setIsAttModalOpen] = useState(false);
  const [attWorkMode, setAttWorkMode] = useState('office');
  const [attNotes, setAttNotes] = useState('');

  const todayDateStr = new Date().toISOString().split('T')[0];

  const fetchTodayAttendance = async () => {
    if (!user?.id) return;
    try {
      const res = await fetch(`${API_URL}/attendance?user_id=${user.id}&date=${todayDateStr}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setTodayAttendance(data[0]);
          setAttWorkMode(data[0].work_mode || 'office');
          setAttNotes(data[0].notes || '');
        } else {
          setTodayAttendance(null);
        }
      }
    } catch (e) {
      console.error('Error fetching today attendance:', e);
    }
  };

  useEffect(() => {
    fetchTodayAttendance();
  }, [user?.id]);

  const formatCurrentTime = () => {
    return new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  const handlePunchSlot = async (slotKey, customMode, customNotes) => {
    if (!user?.id) return;
    setAttLoading(true);
    const nowTime = formatCurrentTime();
    const mode = customMode || attWorkMode || todayAttendance?.work_mode || 'office';
    const notes = customNotes !== undefined ? customNotes : (attNotes || todayAttendance?.notes || '');

    // Construct merged payload
    const payload = {
      user_id: user.id,
      date: todayDateStr,
      status: 'present',
      work_mode: mode,
      notes: notes,
      check_in: todayAttendance?.check_in || (slotKey === 'morning_in' || slotKey === 'afternoon_in' ? nowTime : null),
      check_out: slotKey === 'afternoon_out' ? nowTime : todayAttendance?.check_out || null,
      morning_in: todayAttendance?.morning_in || (slotKey === 'morning_in' ? nowTime : null),
      morning_out: todayAttendance?.morning_out || (slotKey === 'morning_out' ? nowTime : null),
      afternoon_in: todayAttendance?.afternoon_in || (slotKey === 'afternoon_in' ? nowTime : null),
      afternoon_out: todayAttendance?.afternoon_out || (slotKey === 'afternoon_out' ? nowTime : null),
      [slotKey]: nowTime
    };

    try {
      const res = await fetch(`${API_URL}/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const record = await res.json();
        setTodayAttendance(record);
        const slotNames = {
          morning_in: 'Morning Check-In',
          morning_out: 'Morning Check-Out',
          afternoon_in: 'Afternoon Check-In',
          afternoon_out: 'Afternoon Check-Out'
        };
        showToast(`${slotNames[slotKey] || 'Attendance'} marked at ${nowTime}`, 'success');
      } else {
        showToast('Failed to record attendance', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error recording attendance', 'error');
    } finally {
      setAttLoading(false);
    }
  };

  const handleUpdatePreferences = async (newMode, newNotes) => {
    if (!user?.id) return;
    const mode = newMode !== undefined ? newMode : attWorkMode;
    const notes = newNotes !== undefined ? newNotes : attNotes;
    
    // Only persist if there's already an active record or mode/notes changed
    if (todayAttendance) {
      try {
        const payload = {
          user_id: user.id,
          date: todayDateStr,
          status: todayAttendance.status || 'present',
          work_mode: mode,
          notes: notes,
          check_in: todayAttendance.check_in,
          check_out: todayAttendance.check_out,
          morning_in: todayAttendance.morning_in,
          morning_out: todayAttendance.morning_out,
          afternoon_in: todayAttendance.afternoon_in,
          afternoon_out: todayAttendance.afternoon_out,
        };
        const res = await fetch(`${API_URL}/attendance`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const record = await res.json();
          setTodayAttendance(record);
        }
      } catch (err) {
        console.error('Failed to sync preferences:', err);
      }
    }
  };

  // Sync profile data when prop changes
  useEffect(() => {
    if (user) {
      setProfileData(user);
      setEditFullName(user.full_name || '');
      setEditPhone(user.phone || '');
      setEditAddress(user.address || '');
    }
  }, [user]);

  // Fetch fresh profile data whenever popup is opened
  const fetchFreshProfile = async () => {
    if (!user?.id) return;
    try {
      const res = await fetch(`${API_URL}/users/${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setProfileData(data);
        setEditFullName(data.full_name || '');
        setEditPhone(data.phone || '');
        setEditAddress(data.address || '');
      }
    } catch (e) {
      console.error('Error fetching profile:', e);
    }
  };

  const handleOpenProfile = () => {
    fetchFreshProfile();
    setIsProfileOpen(true);
    setIsEditingProfile(false);
  };

  const fetchNotifications = async () => {
    if (!user?.id) return;
    try {
      const res = await fetch(`${API_URL}/notifications/${user.id}`);
      if (res.ok) {
        const data = await res.json();
        const sorted = Array.isArray(data)
          ? [...data].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
          : [];
        setNotifications(sorted);
      }
    } catch (e) {
      console.error('Error fetching notifications:', e);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 8000);
    return () => clearInterval(interval);
  }, [user?.id]);

  const handleMarkAsRead = async (id) => {
    try {
      await fetch(`${API_URL}/notifications/${id}/read`, { method: 'PUT' });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!user?.id) return;
    try {
      await fetch(`${API_URL}/notifications/user/${user.id}/read-all`, { method: 'PUT' });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const formatTimeAgo = (dateString) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      const now = new Date();
      const seconds = Math.floor((now - date) / 1000);
      if (seconds < 60) return 'Just now';
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `${minutes}m ago`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `${hours}h ago`;
      
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      let hrs = date.getHours();
      const ampm = hrs >= 12 ? 'PM' : 'AM';
      hrs = hrs % 12;
      hrs = hrs ? hrs : 12;
      const mins = String(date.getMinutes()).padStart(2, '0');
      return `${day}-${month}-${year} ${hrs}:${mins} ${ampm}`;
    } catch {
      return '';
    }
  };

  // Cleans up any long raw Date strings in notification body like "Fri Oct 09 2026 00:00:00 GMT+0530..." into "09-10-2026"
  const formatNotificationMessage = (msg) => {
    if (!msg || typeof msg !== 'string') return '';
    return msg.replace(
      /[A-Z][a-z]{2}\s[A-Z][a-z]{2}\s\d{1,2}\s\d{4}\s\d{2}:\d{2}:\d{2}\sGMT[+-]\d{4}\s\([^)]+\)/g,
      (match) => {
        try {
          const d = new Date(match);
          if (isNaN(d.getTime())) return match;
          const day = String(d.getDate()).padStart(2, '0');
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const year = d.getFullYear();
          return `${day}-${month}-${year}`;
        } catch {
          return match;
        }
      }
    ).replace(
      /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/g,
      (match) => {
        try {
          const d = new Date(match);
          if (isNaN(d.getTime())) return match;
          const day = String(d.getDate()).padStart(2, '0');
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const year = d.getFullYear();
          let hrs = d.getHours();
          const ampm = hrs >= 12 ? 'PM' : 'AM';
          hrs = hrs % 12;
          hrs = hrs ? hrs : 12;
          const mins = String(d.getMinutes()).padStart(2, '0');
          return `${day}-${month}-${year} ${hrs}:${mins} ${ampm}`;
        } catch {
          return match;
        }
      }
    );
  };

  const formatDateToDMY = (dateStr) => {
    if (!dateStr) return '--';
    try {
      const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
      const parts = cleanDate.split('-');
      if (parts.length === 3) {
        if (parts[0].length === 4) {
          return `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
        return cleanDate;
      }
      return dateStr;
    } catch (e) {
      return dateStr;
    }
  };

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    showToast(`Copied ${label} to clipboard`, 'success');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!user?.id) return;
    setSavingProfile(true);

    const payload = {
      ...profileData,
      full_name: editFullName,
      phone: editPhone,
      address: editAddress
    };

    if (editPassword.trim()) {
      payload.password_hash = editPassword.trim();
    }

    try {
      const res = await fetch(`${API_URL}/users/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const updated = await res.json();
        setProfileData(updated);
        onUserUpdate?.(updated);
        showToast('Profile updated successfully', 'success');
        setIsEditingProfile(false);
        setEditPassword('');
      } else {
        showToast('Failed to update profile', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error saving profile changes', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const getShortTitle = (fullTitle) => {
    if (!fullTitle) return 'Dashboard';
    const mappings = {
      'Executive Admin Dashboard': 'Dashboard',
      'Client Relationship Pipelines': 'Clients',
      'Personnel & HR Management': 'HR Management',
      'Corporate Projects Analytics': 'Projects',
      'Operational Project Head Dashboard': 'Projects Board',
      'Workspace Boards & Allocations': 'Workspaces',
      'Team Member Performance Workspace': 'Workspace',
      'My Tasks & Activity Board': 'My Tasks'
    };
    return mappings[fullTitle] || fullTitle;
  };

  const initials = (profileData?.full_name || user?.full_name || 'U')
    .split(' ')
    .map(w => w[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="bg-white border-b border-[#555555] h-16 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-10 shadow-xs min-h-[60px]">
        <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
          <button 
            onClick={onMenuClick}
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-900 hover:bg-slate-200 hover:text-black focus:outline-none cursor-pointer shrink-0"
          >
            <Menu size={20} />
          </button>
          <h2 className="text-[16px] sm:text-[18px] md:text-[20px] font-bold text-slate-950 tracking-tight truncate min-w-0" title={title}>
            <span className="sm:hidden">{getShortTitle(title)}</span>
            <span className="hidden sm:inline">{title || 'Dashboard'}</span>
          </h2>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div className="hidden md:flex items-center gap-1.5 text-slate-600 text-[13px] font-medium pr-1">
            <Calendar size={14} className="stroke-[2] text-slate-500" />
            <span>{today}</span>
          </div>

          {/* ATTENDANCE MODAL TRIGGER BUTTON */}
          <button
            onClick={() => setIsAttModalOpen(true)}
            style={{ border: '1px solid #cbd5e1' }}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-950 rounded-full text-[12.5px] font-semibold transition-all shadow-[0_3px_12px_rgba(15,23,42,0.2)] hover:shadow-[0_4px_16px_rgba(15,23,42,0.28)] cursor-pointer"
            title="Open Attendance Tracker & In/Out Marker"
          >
            <Clock size={15} className="text-orange-700 stroke-[2.6]" />
            <span className="hidden sm:inline">Attendance</span>
          </button>

          <div className="relative">
            <button 
              onClick={() => setIsOpen(!isOpen)}
              style={{ border: '1px solid #cbd5e1' }}
              className="relative w-9 h-9 flex items-center justify-center text-slate-950 hover:text-black bg-white rounded-full border border-slate-300 shadow-[0_3px_12px_rgba(15,23,42,0.2)] hover:shadow-[0_4px_16px_rgba(15,23,42,0.28)] transition-all cursor-pointer"
            >
              <Bell size={18} className="stroke-[2.2]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-orange-600 text-white rounded-full text-[9px] w-4.5 h-4.5 flex items-center justify-center font-medium font-sans border border-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {isOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40 bg-transparent" 
                  onClick={() => {
                    setIsOpen(false);
                    setSelectedNotif(null);
                  }}
                />
                <div className="absolute right-0 mt-2.5 w-84 sm:w-[400px] bg-white border border-slate-200/80 rounded-2xl shadow-[0_16px_48px_-12px_rgba(15,23,42,0.18)] z-50 text-slate-900 flex flex-col font-sans overflow-hidden animate-fade-in">
                  {/* POPUP HEADER */}
                  <div className="px-4 py-3.5 bg-white border-b border-slate-200/80 flex items-center justify-between">
                    {selectedNotif ? (
                      <button
                        onClick={() => setSelectedNotif(null)}
                        className="flex items-center gap-1.5 text-[12.5px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer transition-colors"
                      >
                        <ArrowLeft size={15} />
                        <span>Back to notifications</span>
                      </button>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-orange-50 flex items-center justify-center text-orange-600">
                            <Bell size={15} className="stroke-[2.2]" />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[14px] font-semibold text-slate-900 tracking-tight">Notifications</span>
                            {unreadCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-orange-100/80 text-orange-700">
                                {unreadCount} new
                              </span>
                            )}
                          </div>
                        </div>
                        {unreadCount > 0 && (
                          <button 
                            onClick={handleMarkAllAsRead}
                            className="text-[11.5px] font-medium text-orange-600 hover:text-orange-700 hover:bg-orange-50 px-2.5 py-1 rounded-lg cursor-pointer transition-colors flex items-center gap-1"
                          >
                            <Check size={13} />
                            <span>Mark all read</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* NOTIFICATION BODY: DETAIL VIEW OR LIST */}
                  {selectedNotif ? (
                    (() => {
                      const titleLower = (selectedNotif.title || '').toLowerCase();
                      const isTask = titleLower.includes('task') || titleLower.includes('report') || titleLower.includes('work');
                      const isProject = titleLower.includes('project');
                      const isLeave = titleLower.includes('leave') || titleLower.includes('permission');

                      let IconComp = Bell;
                      let iconColor = 'bg-blue-50 text-blue-600';
                      let categoryLabel = 'General';
                      if (isTask) {
                        IconComp = CheckSquare;
                        iconColor = 'bg-amber-50 text-amber-600';
                        categoryLabel = 'Task / Work';
                      } else if (isProject) {
                        IconComp = FolderKanban;
                        iconColor = 'bg-emerald-50 text-emerald-600';
                        categoryLabel = 'Project';
                      } else if (isLeave) {
                        IconComp = FileCheck;
                        iconColor = 'bg-purple-50 text-purple-600';
                        categoryLabel = 'Leave / Permission';
                      }

                      return (
                        <div className="p-4 bg-white max-h-[380px] overflow-y-auto space-y-4">
                          <div className="flex items-start gap-3">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconColor}`}>
                              <IconComp size={18} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10.5px] font-medium text-slate-600">
                                  {categoryLabel}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[10.5px] font-medium text-emerald-700">
                                  Read
                                </span>
                              </div>
                              <h4 className="text-[14px] font-semibold text-slate-900 leading-snug">
                                {selectedNotif.title}
                              </h4>
                            </div>
                          </div>

                          <div className="p-3.5 rounded-xl bg-slate-50 text-[12.5px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {formatNotificationMessage(selectedNotif.message)}
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Clock size={12} />
                              {selectedNotif.created_at ? new Date(selectedNotif.created_at).toLocaleString() : 'Just now'}
                            </span>
                            <span>{formatTimeAgo(selectedNotif.created_at)}</span>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                  <div className="max-h-[400px] overflow-y-auto p-2.5 space-y-2 bg-slate-100/90">
                    {notifications.map((notif) => {
                      const titleLower = (notif.title || '').toLowerCase();
                      const isTask = titleLower.includes('task') || titleLower.includes('report') || titleLower.includes('work');
                      const isProject = titleLower.includes('project');
                      const isLeave = titleLower.includes('leave') || titleLower.includes('permission');

                      let IconComp = Bell;
                      let iconColor = 'bg-blue-50 text-blue-600';
                      if (isTask) {
                        IconComp = CheckSquare;
                        iconColor = 'bg-amber-50 text-amber-600';
                      } else if (isProject) {
                        IconComp = FolderKanban;
                        iconColor = 'bg-emerald-50 text-emerald-600';
                      } else if (isLeave) {
                        IconComp = FileCheck;
                        iconColor = 'bg-purple-50 text-purple-600';
                      }

                      return (
                        <div 
                          key={notif.id}
                          onClick={() => {
                            if (!notif.is_read) handleMarkAsRead(notif.id);
                            setSelectedNotif({ ...notif, is_read: true });
                          }}
                          className={`p-3 rounded-xl border transition-all duration-150 cursor-pointer text-left flex items-start gap-3 shadow-xs ${
                            notif.is_read 
                              ? 'bg-white border-slate-200/80 hover:border-slate-300 hover:shadow-sm' 
                              : 'bg-white border-orange-200 hover:border-orange-300 hover:shadow-sm border-l-[3px] border-l-orange-500'
                          }`}
                        >
                          {/* Left Notification Type Icon */}
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconColor}`}>
                            <IconComp size={16} />
                          </div>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-baseline gap-2">
                              <h5 className={`text-[13px] leading-snug line-clamp-1 ${notif.is_read ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'}`}>
                                {notif.title}
                              </h5>
                              <span className="text-[10.5px] text-slate-400 font-medium whitespace-nowrap shrink-0">
                                {formatTimeAgo(notif.created_at)}
                              </span>
                            </div>
                            <p className={`text-[12px] mt-0.5 leading-relaxed line-clamp-2 ${notif.is_read ? 'text-slate-500' : 'text-slate-600'}`}>
                              {formatNotificationMessage(notif.message)}
                            </p>
                          </div>

                          {/* Unread Indicator Dot */}
                          {!notif.is_read && (
                            <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0 mt-2"></span>
                          )}
                        </div>
                      );
                    })}

                    {notifications.length === 0 && (
                      <div className="py-10 px-4 text-center bg-white rounded-xl border border-slate-200/80">
                        <div className="w-11 h-11 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 mx-auto mb-2.5">
                          <CheckCircle2 size={20} />
                        </div>
                        <p className="text-slate-600 font-medium text-[12.5px]">All caught up! No notifications.</p>
                      </div>
                    )}
                  </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="h-6 w-px bg-slate-300"></div>

          {/* INTERACTIVE USER PROFILE TRIGGER & DROPDOWN */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
              className="flex items-center gap-3 p-1.5 rounded-xl hover:bg-slate-100 transition-all cursor-pointer border border-transparent hover:border-slate-300 group text-left focus:outline-none"
              title="Click to view profile options"
            >
              <div className="text-right hidden sm:block">
                <span className="block text-[14px] font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                  {profileData?.full_name || user?.full_name}
                </span>
                <span className="block text-[11px] text-slate-500 font-medium uppercase tracking-wider">
                  {profileData?.designation || user?.designation || (user?.role?.replace('_', ' '))}
                </span>
              </div>
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-semibold text-[13px] shadow-xs group-hover:scale-105 transition-transform">
                {initials}
              </div>
            </button>

            {/* SMALL PROFILE DROPDOWN CARD */}
            {isProfileDropdownOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40 bg-transparent" 
                  onClick={() => setIsProfileDropdownOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-72 bg-white border-2 border-slate-400 rounded-2xl shadow-2xl z-50 text-slate-950 font-sans animate-fade-in overflow-hidden">
                  {/* Top user summary */}
                  <div className="p-4 bg-slate-100 border-b-2 border-slate-300">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-orange-600 to-amber-600 text-white flex items-center justify-center font-semibold text-sm shadow-xs shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-[14px] font-semibold text-slate-950 truncate leading-snug">
                          {profileData?.full_name || user?.full_name}
                        </h4>
                        <p className="text-[11.5px] text-slate-700 truncate mt-0.5 font-medium">
                          {profileData?.email || user?.email}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className="px-2 py-0.5 bg-orange-100 text-orange-900 border border-orange-400 text-[10px] font-semibold uppercase tracking-wider rounded-md">
                            {profileData?.role?.replace('_', ' ') || user?.role}
                          </span>
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-950 border border-emerald-400 text-[10px] font-semibold uppercase tracking-wider rounded-md">
                            Active
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Quick Details List */}
                  <div className="p-3.5 space-y-2 text-xs border-b-2 border-slate-200 bg-white">
                    <div className="flex items-center justify-between text-slate-800">
                      <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                        <Briefcase size={13} /> Designation:
                      </span>
                      <span className="font-semibold text-slate-950 truncate max-w-[140px]">
                        {profileData?.designation || user?.designation || 'Staff'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-slate-800">
                      <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                        <Building size={13} /> Department:
                      </span>
                      <span className="font-semibold text-slate-950 truncate max-w-[140px]">
                        {profileData?.department || user?.department || 'Operations'}
                      </span>
                    </div>
                  </div>

                  {/* Actions: View More & Sign Out */}
                  <div className="p-3 bg-slate-50 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        handleOpenProfile();
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-orange-100 hover:bg-orange-200 text-orange-950 border-2 border-orange-400 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <span>View Full Profile</span>
                      <ArrowUpRight size={14} className="stroke-[2.5]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsProfileDropdownOpen(false);
                        onLogout?.();
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-white hover:bg-red-100 text-slate-900 hover:text-red-950 border-2 border-slate-200/80 hover:border-red-400 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <LogOut size={14} className="stroke-[2.2]" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* DETAILED USER PROFILE POPUP MODAL */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in-fast font-sans">
          <div className="w-full max-w-lg bg-white border-2 border-slate-400 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-slate-950 animate-scale-up relative">
            
            {/* CLEAN MODAL TOP BAR (NO GRADIENTS) */}
            <div className="bg-slate-100 border-b-2 border-slate-300 px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-100 border-2 border-orange-300 flex items-center justify-center text-orange-700 shrink-0">
                  <User size={20} />
                </div>
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-950 leading-tight">
                    User Profile
                  </h3>
                  <p className="text-[12px] font-normal text-slate-900 mt-0.5">
                    Account credentials & employee records
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setIsProfileOpen(false); setIsEditingProfile(false); }}
                className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-200 text-slate-950 hover:text-black cursor-pointer transition-colors"
                title="Close profile"
              >
                <X size={18} />
              </button>
            </div>

            {/* IDENTITY SPOTLIGHT SECTION (CLEAN & NON-OVERLAPPING) */}
            <div className="px-6 py-4 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-full bg-orange-100 text-orange-700 border-2 border-orange-300 shadow-xs flex items-center justify-center text-[18px] font-medium shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-[17px] font-semibold text-slate-950 truncate leading-tight">
                        {profileData?.full_name || user?.full_name}
                      </h4>
                      <span className="px-2 py-0.5 bg-orange-100 text-orange-950 border border-orange-200 rounded-full text-[10.5px] font-medium uppercase tracking-wide shrink-0">
                        {profileData?.role?.replace('_', ' ') || user?.role}
                      </span>
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-950 border border-emerald-200 rounded-full text-[10.5px] font-medium uppercase tracking-wide flex items-center gap-1 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                        {profileData?.status || 'active'}
                      </span>
                    </div>
                    <p className="text-[12px] font-normal text-slate-900 mt-0.5 truncate">
                      {profileData?.designation || 'Staff Member'} &bull; {profileData?.department || 'Operations'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* SCROLLABLE BODY */}
            <div className="px-6 py-5 overflow-y-auto max-h-[62vh] space-y-4 bg-slate-100/90">
              {isEditingProfile ? (
                /* INLINE EDIT FORM */
                <form onSubmit={handleSaveProfile} className="space-y-3.5 bg-white border border-slate-200/80 rounded-xl p-4.5 shadow-sm">
                  <div className="border-b border-slate-200 pb-2">
                    <h4 className="text-[14px] font-semibold text-slate-950">Edit Profile Details</h4>
                    <p className="text-[11.5px] font-normal text-slate-900">Update your name, contact phone, or credentials</p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-900 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={editFullName}
                      onChange={(e) => setEditFullName(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2 text-slate-950 text-[13px] font-normal focus:bg-white focus:outline-none focus:border-orange-500 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-900 mb-1">Contact Phone</label>
                    <input
                      type="text"
                      placeholder="e.g. +91 9876543210"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2 text-slate-950 text-[13px] font-normal focus:bg-white focus:outline-none focus:border-orange-500 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-900 mb-1">Residential Address</label>
                    <textarea
                      rows="2"
                      placeholder="Enter street, city, postal code"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2 text-slate-950 text-[13px] font-normal focus:bg-white focus:outline-none focus:border-orange-500 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-900 mb-1">Change Password (optional)</label>
                    <input
                      type="password"
                      placeholder="Leave blank to keep current password"
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2 text-slate-950 text-[13px] font-normal focus:bg-white focus:outline-none focus:border-orange-500 shadow-2xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[12px] font-medium border border-slate-200/80 shadow-2xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-4 py-1.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12px] font-medium border border-orange-600 shadow-xs cursor-pointer transition-all hover:scale-[1.02] flex items-center gap-1.5"
                    >
                      {savingProfile && <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-white"></div>}
                      <span>Save Changes</span>
                    </button>
                  </div>
                </form>
              ) : (
                /* PROFILE INFORMATION CARDS */
                <>
                  {/* WORK & ORGANIZATION DETAILS */}
                  <div className="bg-white border border-slate-300 rounded-xl p-4.5 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.18),0_2px_8px_-2px_rgba(15,23,42,0.10)] space-y-3.5">
                    <span className="text-[12px] font-medium text-slate-950 uppercase tracking-wider block">
                      Work & Position
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 text-left">
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-orange-100/80 border border-orange-300 flex items-center justify-center text-orange-700 shrink-0 mt-0.5 shadow-2xs">
                          <Building size={15} />
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-slate-900 uppercase">Department</span>
                          <span className="block text-[13px] font-normal text-slate-950">{profileData?.department || 'Executive'}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-orange-100/80 border border-orange-300 flex items-center justify-center text-orange-700 shrink-0 mt-0.5 shadow-2xs">
                          <Briefcase size={15} />
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-slate-900 uppercase">Designation</span>
                          <span className="block text-[13px] font-normal text-slate-950">{profileData?.designation || 'Staff'}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-orange-100/80 border border-orange-300 flex items-center justify-center text-orange-700 shrink-0 mt-0.5 shadow-2xs">
                          <Calendar size={15} />
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-slate-900 uppercase">Date of Joining</span>
                          <span className="block text-[13px] font-normal text-slate-950">{formatDateToDMY(profileData?.joins_date)}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-orange-100/80 border border-orange-300 flex items-center justify-center text-orange-700 shrink-0 mt-0.5 shadow-2xs">
                          <Shield size={15} />
                        </div>
                        <div>
                          <span className="block text-[11px] font-medium text-slate-900 uppercase">Employment Type</span>
                          <span className="block text-[13px] font-normal text-slate-950 uppercase">{profileData?.employment_type || 'on role'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CONTACT DETAILS */}
                  <div className="bg-white border border-slate-300 rounded-xl p-4.5 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.18),0_2px_8px_-2px_rgba(15,23,42,0.10)] space-y-3.5">
                    <span className="text-[12px] font-medium text-slate-950 uppercase tracking-wider block">
                      Contact Information
                    </span>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-300 rounded-xl shadow-2xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center text-slate-700 shrink-0 shadow-2xs">
                            <Mail size={14} />
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[11px] font-medium text-slate-900 uppercase">Email Address</span>
                            <span className="block text-[13px] font-normal text-slate-950 truncate">{profileData?.email}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(profileData?.email, 'Email')}
                          className="p-1.5 hover:bg-slate-200 text-slate-800 rounded-lg border border-transparent hover:border-slate-300 transition-colors cursor-pointer shrink-0"
                          title="Copy email"
                        >
                          <Copy size={13} />
                        </button>
                      </div>

                      <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-300 rounded-xl shadow-2xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center text-slate-700 shrink-0 shadow-2xs">
                            <Phone size={14} />
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[11px] font-medium text-slate-900 uppercase">Phone Number</span>
                            <span className="block text-[13px] font-normal text-slate-950">{profileData?.phone || 'Not provided'}</span>
                          </div>
                        </div>
                        {profileData?.phone && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(profileData?.phone, 'Phone')}
                            className="p-1.5 hover:bg-slate-200 text-slate-800 rounded-lg border border-transparent hover:border-slate-300 transition-colors cursor-pointer shrink-0"
                            title="Copy phone"
                          >
                            <Copy size={13} />
                          </button>
                        )}
                      </div>

                      {profileData?.address && (
                        <div className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-300 rounded-xl shadow-2xs">
                          <div className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center text-slate-700 shrink-0 shadow-2xs mt-0.5">
                            <MapPin size={14} />
                          </div>
                          <div>
                            <span className="block text-[11px] font-medium text-slate-900 uppercase">Residential Address</span>
                            <span className="block text-[13px] font-normal text-slate-950 leading-relaxed">{profileData.address}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PERSONAL & RECORD DETAILS */}
                  <div className="bg-white border border-slate-300 rounded-xl p-4.5 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.18),0_2px_8px_-2px_rgba(15,23,42,0.10)] space-y-3.5">
                    <span className="text-[12px] font-medium text-slate-950 uppercase tracking-wider block">
                      Personal & Documents
                    </span>
                    <div className="grid grid-cols-2 gap-3 text-left">
                      <div className="p-2.5 bg-slate-50 border border-slate-300 rounded-xl shadow-2xs">
                        <span className="block text-[11px] font-medium text-slate-900 uppercase">Date of Birth</span>
                        <span className="block text-[13px] font-normal text-slate-950">{formatDateToDMY(profileData?.dob)}</span>
                      </div>
                      <div className="p-2.5 bg-slate-50 border border-slate-300 rounded-xl shadow-2xs">
                        <span className="block text-[11px] font-medium text-slate-900 uppercase">Gender</span>
                        <span className="block text-[13px] font-normal text-slate-950 capitalize">{profileData?.gender || 'Not specified'}</span>
                      </div>
                      <div className="col-span-2 pt-2.5 border-t border-slate-200 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText size={15} className="text-orange-600" />
                          <span className="text-[12px] font-medium text-slate-950">Deposited Documents</span>
                        </div>
                        <span className="px-2.5 py-0.5 bg-orange-100/90 border border-orange-300 text-orange-950 rounded-full text-[11px] font-medium shadow-2xs">
                          {Array.isArray(profileData?.documents) ? profileData.documents.length : 0} Files
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* POPUP FOOTER */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-300 flex items-center justify-between shrink-0 shadow-2xs">
              {onLogout ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    onLogout();
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-350 hover:border-red-400 rounded-xl text-[12px] font-medium shadow-xs transition-colors cursor-pointer"
                  title="Sign out of account"
                >
                  <LogOut size={14} />
                  <span>Logout</span>
                </button>
              ) : (
                <div></div>
              )}

              <div className="flex items-center gap-2.5">
                {!isEditingProfile ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-950 border border-slate-200/80 hover:border-slate-400 rounded-xl text-[12px] font-medium shadow-xs transition-colors cursor-pointer"
                  >
                    <Edit3 size={13} />
                    <span>Edit Profile</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => { setIsProfileOpen(false); setIsEditingProfile(false); }}
                  className="px-4.5 py-2 bg-orange-600 hover:bg-orange-500 text-white border border-orange-600 rounded-xl text-[12px] font-medium shadow-xs cursor-pointer transition-all hover:scale-[1.02]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COMPREHENSIVE ATTENDANCE & IN/OUT MARKER MODAL */}
      {isAttModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-slate-950/70 backdrop-blur-sm animate-fade-in font-sans">
          <div className="w-full max-w-2xl bg-white border border-slate-300 rounded-3xl shadow-2xl overflow-hidden text-slate-950 flex flex-col max-h-[90vh] animate-scale-up">
            
            {/* MODAL BANNER / HEADER (PINNED TOP) */}
            <div className="bg-gradient-to-r from-orange-100/90 via-white to-amber-100/80 border-b border-orange-200 px-5 sm:px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-600/30">
                  <Clock size={20} className="stroke-[2.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[17px] sm:text-[18px] font-semibold text-slate-950 leading-tight">
                      Daily Attendance & Marker
                    </h3>
                    <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-orange-100 text-orange-950 border border-orange-300">
                      Live
                    </span>
                  </div>
                  <p className="text-[12.5px] text-slate-900 font-normal mt-0.5">
                    Logged as <span className="font-semibold text-slate-950">{user?.full_name}</span> &bull; <span className="text-orange-900 font-medium">{today}</span>
                  </p>
                </div>
              </div>

              {/* CLOSE BUTTON */}
              <button
                type="button"
                onClick={() => setIsAttModalOpen(false)}
                className="text-slate-900 hover:text-black bg-white hover:bg-orange-100 p-2 rounded-xl border border-slate-300 hover:border-orange-400 transition-all cursor-pointer shadow-2xs"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* SCROLLABLE MODAL BODY */}
            <div className="p-5 sm:p-6 space-y-5 flex-1 min-h-0 overflow-y-auto bg-slate-100">
              {/* TODAY'S ATTENDANCE STATUS OVERVIEW */}
              <div className="bg-white border border-slate-300 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.18),0_2px_8px_-2px_rgba(15,23,42,0.10)]">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-2.5 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-600"></span>
                    <span className="text-[12px] font-semibold text-slate-950 uppercase tracking-wider">
                      Today's Attendance Status
                    </span>
                  </div>
                  <span className={`text-[11.5px] px-3.5 py-0.5 rounded-full font-semibold uppercase border tracking-wide shadow-2xs ${
                    todayAttendance?.status === 'present'
                      ? 'bg-emerald-100 text-emerald-950 border-emerald-400'
                      : 'bg-orange-100 text-orange-950 border-orange-300'
                  }`}>
                    {todayAttendance?.status === 'present' ? 'Present / Active' : 'Not Marked Yet'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="bg-slate-50 border border-slate-300 p-3.5 rounded-xl shadow-xs">
                    <span className="text-[11px] text-slate-700 font-semibold uppercase tracking-wider block mb-1">
                      Work Mode
                    </span>
                    <span className="text-[13.5px] font-semibold text-slate-950 capitalize flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-orange-600"></span>
                      {todayAttendance?.work_mode || attWorkMode}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-300 p-3.5 rounded-xl shadow-xs">
                    <span className="text-[11px] text-slate-700 font-semibold uppercase tracking-wider block mb-1">
                      First In / Last Out
                    </span>
                    <span className="text-[13.5px] font-semibold text-slate-950">
                      {todayAttendance?.check_in || '--'} <span className="text-slate-600 font-medium mx-1.5">to</span> {todayAttendance?.check_out || '--'}
                    </span>
                  </div>
                </div>

                {todayAttendance?.notes && (
                  <div className="text-[12.5px] text-slate-950 bg-orange-50 border border-orange-300 px-3.5 py-2.5 rounded-xl">
                    <span className="font-semibold text-orange-950 mr-1.5">Note:</span>
                    <span className="font-normal text-slate-900">"{todayAttendance.notes}"</span>
                  </div>
                )}
              </div>

              {/* WORK MODE AND NOTES PREFERENCES (CONFIGURED BEFORE PUNCHING) */}
              <div className="bg-white border border-slate-300 rounded-2xl p-4 sm:p-5 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.18),0_2px_8px_-2px_rgba(15,23,42,0.10)] space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-[12px] font-semibold text-slate-950 uppercase tracking-wider">
                    Work Mode & Session Notes
                  </span>
                  <span className="text-[11px] text-slate-600 font-medium">
                    Applies to your punches
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[12px] font-semibold text-slate-800 mb-1">
                      Work Mode
                    </label>
                    <select
                      value={attWorkMode}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAttWorkMode(val);
                        handleUpdatePreferences(val, attNotes);
                      }}
                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200/80 rounded-xl px-3.5 py-2 text-[13px] font-medium text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all cursor-pointer shadow-2xs"
                    >
                      <option value="office">In Office (On-site)</option>
                      <option value="remote">Remote / Work from Home</option>
                      <option value="hybrid">Client Site / Hybrid</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-slate-800 mb-1">
                      Session Notes (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Client meeting, sprint demo..."
                      value={attNotes}
                      onChange={(e) => setAttNotes(e.target.value)}
                      onBlur={() => handleUpdatePreferences(attWorkMode, attNotes)}
                      className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200/80 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 placeholder:text-slate-500 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              {/* SHIFT & SESSION PUNCHES */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h4 className="text-[14.5px] font-semibold text-slate-950 tracking-tight">
                      Shift & Session Punches
                    </h4>
                    <p className="text-[12px] text-slate-700 font-normal mt-0.5">
                      Mark arrival and exit timestamps freely at any time during your work day
                    </p>
                  </div>
                  <span className="text-[11.5px] font-medium text-orange-950 bg-orange-100 border border-orange-300 px-2.5 py-0.5 rounded-lg shadow-2xs">
                    Click to stamp current time
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* 1. MORNING SESSION */}
                  <div className="bg-white border border-slate-300 hover:border-orange-400 rounded-2xl p-4 sm:p-4.5 space-y-3.5 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.18),0_2px_8px_-2px_rgba(15,23,42,0.10)] transition-colors">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
                      <div className="flex items-center gap-2 text-slate-950 font-semibold text-[14px]">
                        <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center border border-orange-200">
                          <Sun size={16} className="stroke-[2.5]" />
                        </div>
                        <span>Morning Session</span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-700 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded-md">
                        Flexible Timing
                      </span>
                    </div>

                    {/* Morning In */}
                    <div className="flex items-center justify-between py-1">
                      <div>
                        <span className="text-[11.5px] font-medium text-slate-800 block">Morning In</span>
                        <span className="text-[14px] font-semibold text-slate-950">
                          {todayAttendance?.morning_in || todayAttendance?.check_in || '--'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={attLoading || !!(todayAttendance?.morning_in || todayAttendance?.check_in)}
                        onClick={() => handlePunchSlot('morning_in')}
                        className={`px-3.5 py-1.5 rounded-xl text-[12px] font-medium transition-all cursor-pointer border ${
                          todayAttendance?.morning_in || todayAttendance?.check_in
                            ? 'bg-slate-100 text-slate-700 border-slate-300 cursor-not-allowed'
                            : 'bg-orange-600 hover:bg-orange-500 text-white border-orange-600 shadow-sm hover:scale-[1.02] active:scale-[0.98]'
                        }`}
                      >
                        {todayAttendance?.morning_in || todayAttendance?.check_in ? 'In Marked' : 'Stamp In'}
                      </button>
                    </div>

                    {/* Morning Out (Break) */}
                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-200">
                      <div>
                        <span className="text-[11.5px] font-medium text-slate-800 block">Morning Out (Break)</span>
                        <span className="text-[14px] font-semibold text-slate-950">
                          {todayAttendance?.morning_out || '--'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={attLoading || !!todayAttendance?.morning_out}
                        onClick={() => handlePunchSlot('morning_out')}
                        className={`px-3.5 py-1.5 rounded-xl text-[12px] font-medium transition-all cursor-pointer border ${
                          todayAttendance?.morning_out
                            ? 'bg-slate-100 text-slate-700 border-slate-300 cursor-not-allowed'
                            : 'bg-white hover:bg-orange-50 text-orange-950 border-slate-200/80 hover:border-orange-400 shadow-2xs'
                        }`}
                      >
                        {todayAttendance?.morning_out ? 'Out Marked' : 'Stamp Out'}
                      </button>
                    </div>
                  </div>

                  {/* 2. AFTERNOON SESSION */}
                  <div className="bg-white border border-slate-300 hover:border-orange-400 rounded-2xl p-4 sm:p-4.5 space-y-3.5 shadow-[0_8px_24px_-4px_rgba(15,23,42,0.18),0_2px_8px_-2px_rgba(15,23,42,0.10)] transition-colors">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
                      <div className="flex items-center gap-2 text-slate-950 font-semibold text-[14px]">
                        <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center border border-orange-200">
                          <Sunset size={16} className="stroke-[2.5]" />
                        </div>
                        <span>Afternoon Session</span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-700 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded-md">
                        Flexible Timing
                      </span>
                    </div>

                    {/* Afternoon In */}
                    <div className="flex items-center justify-between py-1">
                      <div>
                        <span className="text-[11.5px] font-medium text-slate-800 block">Afternoon In</span>
                        <span className="text-[14px] font-semibold text-slate-950">
                          {todayAttendance?.afternoon_in || '--'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={attLoading || !!todayAttendance?.afternoon_in}
                        onClick={() => handlePunchSlot('afternoon_in')}
                        className={`px-3.5 py-1.5 rounded-xl text-[12px] font-medium transition-all cursor-pointer border ${
                          todayAttendance?.afternoon_in
                            ? 'bg-slate-100 text-slate-700 border-slate-300 cursor-not-allowed'
                            : 'bg-orange-600 hover:bg-orange-500 text-white border-orange-600 shadow-sm hover:scale-[1.02] active:scale-[0.98]'
                        }`}
                      >
                        {todayAttendance?.afternoon_in ? 'In Marked' : 'Stamp In'}
                      </button>
                    </div>

                    {/* Afternoon Out (Day End) */}
                    <div className="flex items-center justify-between pt-2.5 border-t border-slate-200">
                      <div>
                        <span className="text-[11.5px] font-medium text-slate-800 block">Afternoon Out (Day End)</span>
                        <span className="text-[14px] font-semibold text-slate-950">
                          {todayAttendance?.afternoon_out || '--'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={attLoading || !!todayAttendance?.afternoon_out}
                        onClick={() => handlePunchSlot('afternoon_out')}
                        className={`px-3.5 py-1.5 rounded-xl text-[12px] font-medium transition-all cursor-pointer border ${
                          todayAttendance?.afternoon_out
                            ? 'bg-slate-100 text-slate-700 border-slate-300 cursor-not-allowed'
                            : 'bg-white hover:bg-orange-50 text-orange-950 border-slate-200/80 hover:border-orange-400 shadow-2xs'
                        }`}
                      >
                        {todayAttendance?.afternoon_out ? 'Day Closed' : 'Stamp Out'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* MODAL FOOTER (PINNED BOTTOM) */}
            <div className="bg-white border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between shrink-0">
              <span className="text-[12px] text-slate-900 font-normal">
                All timestamps logged in Indian Standard Time (IST)
              </span>
              <button
                type="button"
                onClick={() => setIsAttModalOpen(false)}
                className="px-6 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[13px] font-semibold transition-all cursor-pointer shadow-md shadow-orange-600/30 hover:scale-[1.02] active:scale-[0.98]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
