import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  Users, 
  UserPlus, 
  FileText, 
  Upload, 
  Edit, 
  Search, 
  Briefcase,
  Eye,
  EyeOff,
  Calendar,
  X,
  FilterX,
  Lock,
  Mail,
  Phone,
  User,
  Shield,
  Trash2,
  MapPin,
  Heart,
  Download,
  ArrowLeft,
  ExternalLink,
  Plus,
  Check,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  CalendarDays,
  Timer,
  CheckSquare,
  FileSpreadsheet
} from '../components/Iconify';
import API_URL from '../config';
import { useUI } from '../components/UIProvider';
import { exportToCSV, exportToPDF } from '../utils/exportUtils';
import { TableSkeleton } from '../components/Skeleton';
import { cachedFetch, invalidateClientCache } from '../utils/clientCache';
import { getSocket } from '../socket';

export default function HRManagement({ user }) {
  const { showToast, confirmAction } = useUI();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modal
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  
  // Selection / Editing State
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  // Form states
  const [employeeId, setEmployeeId] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [passwordHash, setPasswordHash] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('team_member');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [joinsDate, setJoinsDate] = useState('');
  const [status, setStatus] = useState('active');
  const [employmentType, setEmploymentType] = useState('on role');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [address, setAddress] = useState('');
  
  // Guard logic states
  const [originalEmpType, setOriginalEmpType] = useState('on role');
  
  // Form Documents list
  const [formDocuments, setFormDocuments] = useState([]);
  const [newDocLabel, setNewDocLabel] = useState('');
  const [newDocBase64, setNewDocBase64] = useState('');
  const [uploadingDocName, setUploadingDocName] = useState('');

  // Documents Grid View & Detailed Modal States
  const [isDocsModalOpen, setIsDocsModalOpen] = useState(false);
  const [docsModalEmployee, setDocsModalEmployee] = useState(null);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [selectedDetailDoc, setSelectedDetailDoc] = useState(null);
  const [selectedDetailDocIndex, setSelectedDetailDocIndex] = useState(null);
  const [isEditingDoc, setIsEditingDoc] = useState(false);
  const [docEditIndex, setDocEditIndex] = useState(null);
  const [docEditLabel, setDocEditLabel] = useState('');
  const [docEditFileBase64, setDocEditFileBase64] = useState('');
  const [docEditFilename, setDocEditFilename] = useState('');
  const [isAddingDocInModal, setIsAddingDocInModal] = useState(false);
  const [modalNewDocLabel, setModalNewDocLabel] = useState('');
  const [modalNewDocBase64, setModalNewDocBase64] = useState('');
  const [modalNewDocFilename, setModalNewDocFilename] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  const fetchEmployees = async () => {
    try {
      const response = await cachedFetch(`${API_URL}/users`);
      const data = response.data || [];
      const normalizedData = (data || []).map(emp => {
        let docs = [];
        if (Array.isArray(emp.documents)) {
          docs = emp.documents;
        } else if (typeof emp.documents === 'string') {
          try {
            docs = JSON.parse(emp.documents);
            if (typeof docs === 'string') docs = JSON.parse(docs);
          } catch (e) {
            docs = [];
          }
        }
        return {
          ...emp,
          documents: Array.isArray(docs) ? docs : []
        };
      });
      setEmployees(normalizedData);
    } catch (e) {
      console.error(e);
      showToast('Error loading employee directory', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Tabs State: 'directory', 'leaves', 'timesheets'
  const [activeTab, setActiveTab] = useState('directory');

  // Attendance State
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [selectedAttDate, setSelectedAttDate] = useState(new Date().toISOString().split('T')[0]);
  const [attStatusForm, setAttStatusForm] = useState({});
  const [attWorkModeForm, setAttWorkModeForm] = useState({});
  const [attNotesForm, setAttNotesForm] = useState({});
  const [attSavingUserId, setAttSavingUserId] = useState(null);

  // Leaves State
  const [leaveRecords, setLeaveRecords] = useState([]);
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [leaveUserId, setLeaveUserId] = useState('');
  const [leaveType, setLeaveType] = useState('casual');
  const [leaveStartDate, setLeaveStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [leaveEndDate, setLeaveEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [leaveDays, setLeaveDays] = useState(1);
  const [leaveReason, setLeaveReason] = useState('');
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Leave Review with optional remarks modal state
  const [reviewLeaveTarget, setReviewLeaveTarget] = useState(null); // { leave, status: 'approved' | 'rejected' }
  const [reviewRemarks, setReviewRemarks] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  // Employee Reports State (Daily work reports per employee & task)
  const [employeeReports, setEmployeeReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportSearchTerm, setReportSearchTerm] = useState('');
  const [reportFilterDate, setReportFilterDate] = useState('');
  const [reportFilterUser, setReportFilterUser] = useState('all');
  const [reportsCurrentPage, setReportsCurrentPage] = useState(1);
  const reportsPerPage = 7;

  const fetchAttendance = async (date) => {
    try {
      const url = date ? `${API_URL}/attendance?date=${date}` : `${API_URL}/attendance`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setAttendanceRecords(data || []);
        
        // Initialize quick form states for each record
        const statusMap = {};
        const modeMap = {};
        const notesMap = {};
        (data || []).forEach(r => {
          statusMap[r.user_id] = r.status;
          modeMap[r.user_id] = r.work_mode || 'office';
          notesMap[r.user_id] = r.notes || '';
        });
        setAttStatusForm(prev => ({ ...statusMap, ...prev }));
        setAttWorkModeForm(prev => ({ ...modeMap, ...prev }));
        setAttNotesForm(prev => ({ ...notesMap, ...prev }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchLeaves = async () => {
    try {
      const res = await fetch(`${API_URL}/leaves`);
      if (res.ok) {
        const data = await res.json();
        const sorted = Array.isArray(data)
          ? [...data].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
          : [];
        setLeaveRecords(sorted);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchEmployeeReports = async () => {
    setReportsLoading(true);
    try {
      const res = await fetch(`${API_URL}/reports`);
      if (res.ok) {
        const data = await res.json();
        setEmployeeReports(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error(e);
      showToast('Error loading employee reports', 'error');
    } finally {
      setReportsLoading(false);
    }
  };

  const handleSaveAttendance = async (userId) => {
    setAttSavingUserId(userId);
    try {
      const payload = {
        user_id: userId,
        date: selectedAttDate,
        status: attStatusForm[userId] || 'present',
        work_mode: attWorkModeForm[userId] || 'office',
        notes: attNotesForm[userId] || '',
        check_in: '09:00 AM',
        check_out: '06:00 PM'
      };
      const res = await fetch(`${API_URL}/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showToast('Attendance recorded successfully', 'success');
        fetchAttendance(selectedAttDate);
      } else {
        showToast('Failed to record attendance', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Error saving attendance', 'error');
    } finally {
      setAttSavingUserId(null);
    }
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!leaveUserId) {
      showToast('Please select an employee', 'error');
      return;
    }
    setSubmittingLeave(true);
    try {
      const res = await fetch(`${API_URL}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: leaveUserId,
          leave_type: leaveType,
          start_date: leaveStartDate,
          end_date: leaveEndDate,
          days: Number(leaveDays || 1),
          reason: leaveReason
        })
      });
      if (res.ok) {
        showToast('Leave request submitted successfully', 'success');
        setIsLeaveModalOpen(false);
        setLeaveReason('');
        fetchLeaves();
      } else {
        showToast('Failed to submit leave request', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Error submitting leave request', 'error');
    } finally {
      setSubmittingLeave(false);
    }
  };

  const openLeaveReviewModal = (leave, status) => {
    setReviewLeaveTarget({ leave, status });
    setReviewRemarks(leave.remarks || '');
  };

  const handleConfirmLeaveReview = async () => {
    if (!reviewLeaveTarget) return;
    const { leave, status } = reviewLeaveTarget;
    setReviewSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/leaves/${leave.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status,
          reviewed_by: user?.id || null,
          remarks: reviewRemarks.trim() || null
        })
      });
      if (res.ok) {
        showToast(`Leave application marked as ${status}`, 'success');
        setReviewLeaveTarget(null);
        setReviewRemarks('');
        fetchLeaves();
      } else {
        showToast('Failed to update leave status', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Error updating leave', 'error');
    } finally {
      setReviewSubmitting(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchAttendance();
    fetchLeaves();
    fetchEmployeeReports();

    // Real-time synchronization
    const socket = getSocket();
    const handleDbChange = (event) => {
      if (['users', 'attendance', 'leaves', 'reports'].includes(event?.type)) {
        invalidateClientCache();
        fetchEmployees();
        fetchAttendance();
        fetchLeaves();
        fetchEmployeeReports();
      }
    };
    socket.on('db_changed', handleDbChange);
    return () => {
      socket.off('db_changed', handleDbChange);
    };
  }, []);

  // Format YYYY-MM-DD -> DD-MM-YYYY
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

  const resetForm = () => {
    setEmployeeId('');
    setFullName('');
    setEmail('');
    setPasswordHash('');
    setRole('team_member');
    setDepartment('');
    setDesignation('');
    setPhone('');
    setJoinsDate(new Date().toISOString().split('T')[0]);
    setStatus('active');
    setEmploymentType('on role');
    setDob('');
    setGender('male');
    setAddress('');
    setOriginalEmpType('on role');
    setFormDocuments([]);
    setNewDocLabel('');
    setNewDocBase64('');
    setUploadingDocName('');
    setIsEditing(false);
  };

  const openAddModal = () => {
    resetForm();
    setIsFormModalOpen(true);
  };

  const openEditModal = (emp) => {
    let docs = [];
    if (Array.isArray(emp.documents)) {
      docs = emp.documents;
    } else if (typeof emp.documents === 'string') {
      try {
        docs = JSON.parse(emp.documents);
        if (typeof docs === 'string') docs = JSON.parse(docs);
      } catch (e) {
        docs = [];
      }
    }
    setEmployeeId(emp.id);
    setFullName(emp.full_name || '');
    setEmail(emp.email || '');
    setPasswordHash(''); // Blank indicates no change
    setRole(emp.role || 'team_member');
    setDepartment(emp.department || '');
    setDesignation(emp.designation || '');
    setPhone(emp.phone || '');
    setJoinsDate(emp.joins_date ? emp.joins_date.split('T')[0] : new Date().toISOString().split('T')[0]);
    setStatus(emp.status || 'active');
    setEmploymentType(emp.employment_type || 'on role');
    setDob(emp.dob ? emp.dob.split('T')[0] : '');
    setGender(emp.gender || 'male');
    setAddress(emp.address || '');
    setOriginalEmpType(emp.employment_type || 'on role');
    setFormDocuments(Array.isArray(docs) ? docs : []);
    setNewDocLabel('');
    setNewDocBase64('');
    setUploadingDocName('');
    setIsEditing(true);
    setIsFormModalOpen(true);
  };

  const handleCreateOrUpdateEmployee = async (e) => {
    e.preventDefault();
    setSaving(true);

    // Auto-commit any currently selected document file if user didn't click "Add to Profile Documents"
    let finalDocuments = [...formDocuments];
    if (newDocBase64) {
      const label = newDocLabel.trim() || uploadingDocName || 'Document';
      finalDocuments.push({
        name: label,
        filename: uploadingDocName || label,
        file: newDocBase64
      });
    }

    const payload = {
      full_name: fullName,
      email,
      role,
      department,
      designation,
      phone,
      joins_date: joinsDate,
      status,
      employment_type: employmentType,
      dob: dob || null,
      gender: gender || 'male',
      address: address || null,
      documents: finalDocuments
    };

    if (passwordHash.trim()) {
      payload.password_hash = passwordHash;
    }

    try {
      if (isEditing) {
        const response = await fetch(`${API_URL}/users/${employeeId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (response.ok) {
          showToast('Employee profile updated successfully', 'success');
          setIsFormModalOpen(false);
          resetForm();
          fetchEmployees();
        } else {
          showToast('Failed to update employee profile', 'error');
        }
      } else {
        const response = await fetch(`${API_URL}/users`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (response.ok) {
          showToast('New employee profile created', 'success');
          setIsFormModalOpen(false);
          resetForm();
          fetchEmployees();
        } else {
          showToast('Failed to create employee profile', 'error');
        }
      }
    } catch (err) {
      console.error(err);
      showToast('Error connecting to backend database', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEmployee = (id) => {
    confirmAction({
      title: "Delete Employee Account",
      message: "Are you sure you want to permanently delete this employee account? This action cannot be undone.",
      onConfirm: async () => {
        try {
          const res = await fetch(`${API_URL}/users/${id}`, { method: 'DELETE' });
          if (res.ok) {
            showToast('Employee profile deleted', 'success');
            fetchEmployees();
          } else {
            showToast('Failed to delete employee account', 'error');
          }
        } catch (e) {
          console.error(e);
          showToast('Error contacting backend database', 'error');
        }
      }
    });
  };

  // Local document management inside the form
  const handleUploadNewDoc = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingDocName(file.name);
    if (!newDocLabel.trim()) {
      setNewDocLabel(file.name.split('.')[0].replace(/_/g, ' '));
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setNewDocBase64(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDepositNewDoc = () => {
    if (!newDocBase64) {
      showToast('Please select a file to upload first', 'error');
      return;
    }
    const label = newDocLabel.trim() || uploadingDocName || 'Document';
    const updatedDocs = [
      ...formDocuments, 
      { 
        name: label, 
        filename: uploadingDocName || label,
        file: newDocBase64 
      }
    ];
    setFormDocuments(updatedDocs);
    
    // Reset temp upload inputs
    setNewDocLabel('');
    setNewDocBase64('');
    setUploadingDocName('');
    showToast(`Document "${label}" added to profile documents list.`, 'success');
  };

  const handleDeleteFormDoc = (index) => {
    const updated = formDocuments.filter((_, idx) => idx !== index);
    setFormDocuments(updated);
    showToast('Document removed from list.', 'info');
  };

  const openBase64File = (base64Data, filename) => {
    try {
      if (!base64Data) {
        showToast('No document data available to preview', 'error');
        return;
      }
      
      if (base64Data.startsWith('data:')) {
        const arr = base64Data.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'application/octet-stream';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        const win = window.open(blobUrl, '_blank');
        if (!win) {
          // If popup is blocked by browser, trigger download directly
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = filename || 'document';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }
      } else {
        window.open(base64Data, '_blank');
      }
    } catch (e) {
      console.error('Error opening document:', e);
      showToast('Could not open document preview', 'error');
    }
  };

  const downloadFile = (base64Data, filename) => {
    try {
      if (!base64Data) {
        showToast('No file data available to download', 'error');
        return;
      }
      if (base64Data.startsWith('data:')) {
        const arr = base64Data.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'application/octet-stream';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename || 'document';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      } else {
        const a = document.createElement('a');
        a.href = base64Data;
        a.download = filename || 'document';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      showToast('Download started', 'success');
    } catch (e) {
      console.error(e);
      showToast('Failed to download document', 'error');
    }
  };

  // Dedicated Documents Modal & Management Handlers - loads full documents on-demand
  const openDocsModal = async (emp) => {
    setDocsModalEmployee(emp);
    setIsDocsModalOpen(true);
    setIsLoadingDocs(true);
    setSelectedDetailDoc(null);
    setSelectedDetailDocIndex(null);
    setIsEditingDoc(false);
    setIsAddingDocInModal(false);

    // If documents don't have base64 or file data loaded yet, fetch full details for this specific employee
    try {
      const res = await cachedFetch(`${API_URL}/users/${emp.id}?full=true`, {}, 300000);
      if (res?.data) {
        let fullDocs = [];
        if (Array.isArray(res.data.documents)) {
          fullDocs = res.data.documents;
        } else if (typeof res.data.documents === 'string') {
          try {
            fullDocs = JSON.parse(res.data.documents);
          } catch (e) {
            fullDocs = [];
          }
        }
        setDocsModalEmployee(prev => prev && prev.id === emp.id ? { ...prev, documents: fullDocs } : prev);
      }
    } catch (err) {
      console.warn('Could not fetch full user documents:', err.message);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  const closeDocsModal = () => {
    setIsDocsModalOpen(false);
    setIsLoadingDocs(false);
    setDocsModalEmployee(null);
    setSelectedDetailDoc(null);
    setSelectedDetailDocIndex(null);
    setIsEditingDoc(false);
    setIsAddingDocInModal(false);
  };

  const openDetailDoc = (doc, index) => {
    setSelectedDetailDoc(doc);
    setSelectedDetailDocIndex(index);
  };

  const saveEmployeeDocs = async (empId, updatedDocs) => {
    const targetEmp = employees.find(e => e.id === empId) || docsModalEmployee;
    if (!targetEmp) return false;

    const payload = {
      full_name: targetEmp.full_name,
      email: targetEmp.email,
      role: targetEmp.role,
      department: targetEmp.department,
      designation: targetEmp.designation,
      phone: targetEmp.phone,
      joins_date: targetEmp.joins_date ? targetEmp.joins_date.split('T')[0] : undefined,
      status: targetEmp.status,
      employment_type: targetEmp.employment_type,
      dob: targetEmp.dob ? targetEmp.dob.split('T')[0] : null,
      gender: targetEmp.gender,
      address: targetEmp.address,
      documents: updatedDocs
    };

    try {
      const res = await fetch(`${API_URL}/users/${empId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setEmployees(prev => prev.map(e => e.id === empId ? { ...e, documents: updatedDocs } : e));
        setDocsModalEmployee(prev => prev ? { ...prev, documents: updatedDocs } : null);
        return true;
      } else {
        showToast('Failed to save document changes', 'error');
        return false;
      }
    } catch (err) {
      console.error(err);
      showToast('Error saving document changes', 'error');
      return false;
    }
  };

  const handleDeleteDoc = (index) => {
    if (!docsModalEmployee || !docsModalEmployee.documents || !docsModalEmployee.documents[index]) return;
    const docToDelete = docsModalEmployee.documents[index];
    const docName = docToDelete?.name || docToDelete?.filename || 'Document';

    confirmAction({
      title: "Delete Document",
      message: `Are you sure you want to permanently delete "${docName}"? This action cannot be undone.`,
      onConfirm: async () => {
        const updatedDocs = docsModalEmployee.documents.filter((_, i) => i !== index);
        const ok = await saveEmployeeDocs(docsModalEmployee.id, updatedDocs);
        if (ok) {
          showToast(`Document "${docName}" deleted successfully`, 'success');
          if (selectedDetailDocIndex === index) {
            setSelectedDetailDoc(null);
            setSelectedDetailDocIndex(null);
          } else if (selectedDetailDocIndex !== null && selectedDetailDocIndex > index) {
            setSelectedDetailDocIndex(prev => prev - 1);
          }
        }
      }
    });
  };

  const startEditDoc = (index) => {
    if (!docsModalEmployee || !docsModalEmployee.documents || !docsModalEmployee.documents[index]) return;
    const doc = docsModalEmployee.documents[index];
    setDocEditIndex(index);
    setDocEditLabel(doc.name || doc.label || '');
    setDocEditFileBase64('');
    setDocEditFilename('');
    setIsEditingDoc(true);
  };

  const handleSaveEditedDoc = async (e) => {
    e?.preventDefault();
    if (!docsModalEmployee || docEditIndex === null) return;
    if (!docEditLabel.trim()) {
      showToast('Please enter a document label', 'error');
      return;
    }

    const existingDoc = docsModalEmployee.documents[docEditIndex];
    const updatedDoc = {
      ...existingDoc,
      name: docEditLabel.trim(),
      filename: docEditFilename || existingDoc.filename || docEditLabel.trim(),
      file: docEditFileBase64 || existingDoc.file || existingDoc.file_data
    };

    const updatedDocs = [...docsModalEmployee.documents];
    updatedDocs[docEditIndex] = updatedDoc;

    const ok = await saveEmployeeDocs(docsModalEmployee.id, updatedDocs);
    if (ok) {
      showToast('Document updated successfully', 'success');
      if (selectedDetailDocIndex === docEditIndex) {
        setSelectedDetailDoc(updatedDoc);
      }
      setIsEditingDoc(false);
      setDocEditIndex(null);
      setDocEditLabel('');
      setDocEditFileBase64('');
      setDocEditFilename('');
    }
  };

  const handleModalAddNewDoc = async (e) => {
    e?.preventDefault();
    if (!docsModalEmployee) return;
    if (!modalNewDocBase64) {
      showToast('Please select a file to upload first', 'error');
      return;
    }
    const label = modalNewDocLabel.trim() || modalNewDocFilename || 'Document';
    const newDoc = {
      name: label,
      filename: modalNewDocFilename || label,
      file: modalNewDocBase64
    };
    const updatedDocs = [...(docsModalEmployee.documents || []), newDoc];
    const ok = await saveEmployeeDocs(docsModalEmployee.id, updatedDocs);
    if (ok) {
      showToast(`Document "${label}" added successfully`, 'success');
      setIsAddingDocInModal(false);
      setModalNewDocLabel('');
      setModalNewDocBase64('');
      setModalNewDocFilename('');
    }
  };

  const handleModalDocFileChange = (e, isEdit = false) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      if (isEdit) {
        setDocEditFileBase64(reader.result);
        setDocEditFilename(file.name);
        if (!docEditLabel.trim()) {
          setDocEditLabel(file.name.split('.')[0].replace(/_/g, ' '));
        }
      } else {
        setModalNewDocBase64(reader.result);
        setModalNewDocFilename(file.name);
        if (!modalNewDocLabel.trim()) {
          setModalNewDocLabel(file.name.split('.')[0].replace(/_/g, ' '));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setFilterStartDate('');
    setFilterEndDate('');
    showToast('Filters cleared', 'info');
  };

  // Filter & Search Logic
  const filteredEmployees = employees.filter(emp => {
    const matchesSearch = emp.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.designation?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.department?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.role?.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    // Date range filters against joins_date
    const joinsDateRaw = emp.joins_date ? emp.joins_date.split('T')[0] : '';
    if (filterStartDate && joinsDateRaw < filterStartDate) return false;
    if (filterEndDate && joinsDateRaw > filterEndDate) return false;

    return true;
  });

  // Calculate total pages and slice current items
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentEmployees = filteredEmployees.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredEmployees.length / itemsPerPage);

  // Transition validation guard
  // If original employment type was 'on role', they cannot change back to 'internship'
  const isInternshipDisabled = isEditing && originalEmpType === 'on role';

  return (
    <>
      <div className="space-y-6 animate-fade-in text-slate-900 font-medium">
      <style>{`
        @keyframes scaleUp {
          from { transform: scale(0.96); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-scale-up {
          animation: scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-fade-in-fast {
          animation: fadeIn 0.15s ease-out forwards;
        }
      `}</style>

      {/* TOP HR WORKSPACE TABS WITH ACTIONS INLINE (Tabs on left, Actions on right) */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b-2 border-slate-300">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0 flex-1 -mb-[2px]">
          <button
            onClick={() => setActiveTab('directory')}
            className={`flex items-center gap-2 px-4 py-3 text-[13.5px] font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'directory'
                ? 'border-orange-600 text-orange-600 bg-orange-50/50'
                : 'border-transparent text-slate-700 hover:text-slate-950 hover:border-slate-300'
            }`}
          >
            <Users size={16} className={activeTab === 'directory' ? 'text-orange-600' : 'text-slate-600'} />
            <span>Employee Directory</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
              activeTab === 'directory'
                ? 'bg-orange-600 text-white'
                : 'bg-slate-200 text-slate-800'
            }`}>
              {employees.length}
            </span>
          </button>

          <button
            onClick={() => { setActiveTab('leaves'); fetchLeaves(); }}
            className={`flex items-center gap-2 px-4 py-3 text-[13.5px] font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'leaves'
                ? 'border-orange-600 text-orange-600 bg-orange-50/50'
                : 'border-transparent text-slate-700 hover:text-slate-950 hover:border-slate-300'
            }`}
          >
            <Clock size={16} className={activeTab === 'leaves' ? 'text-orange-600' : 'text-slate-600'} />
            <span>Leave Management</span>
            {leaveRecords.filter(l => l.status === 'pending').length > 0 && (
              <span className="bg-orange-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-semibold">
                {leaveRecords.filter(l => l.status === 'pending').length}
              </span>
            )}
          </button>

          <button
            onClick={() => { setActiveTab('timesheets'); fetchEmployeeReports(); fetchAttendance(); }}
            className={`flex items-center gap-2 px-4 py-3 text-[13.5px] font-semibold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'timesheets'
                ? 'border-orange-600 text-orange-600 bg-orange-50/50'
                : 'border-transparent text-slate-700 hover:text-slate-950 hover:border-slate-300'
            }`}
          >
            <Timer size={16} className={activeTab === 'timesheets' ? 'text-orange-600' : 'text-slate-600'} />
            <span>Employee Reports</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto mb-2">
          {activeTab === 'leaves' && (
            <button
              onClick={() => setIsLeaveModalOpen(true)}
              className="flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all hover:scale-[1.02] active:scale-[0.98] shadow-md cursor-pointer whitespace-nowrap"
            >
              <Plus size={15} />
              <span>Apply Leave</span>
            </button>
          )}
          {activeTab === 'directory' && (
            <button
              onClick={openAddModal}
              className="flex items-center justify-center gap-1.5 bg-orange-600 hover:bg-orange-500 text-white px-3.5 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-md cursor-pointer whitespace-nowrap"
            >
              <UserPlus size={16} className="stroke-[2.5]" />
              <span>Add Employee</span>
            </button>
          )}
        </div>
      </div>

      {/* HR ANALYTICS STATS ROW (Only visible in Employee Directory) */}
      {activeTab === 'directory' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-fade-in-fast">
          {/* Total Directory Count */}
          <div className="bg-gradient-to-br from-blue-200 to-white border border-indigo-100 rounded-2xl shadow-md py-3 px-5 flex items-start justify-between transition-all duration-300 hover:translate-y-[-2px] hover:shadow-lg">
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-indigo-900 uppercase tracking-widest block">Total Directory</span>
              <h3 className="text-[30px] font-semibold text-slate-950 tracking-tight">
                {employees.length}
              </h3>
            </div>
            <div className="p-3 bg-indigo-600 rounded-xl text-white shadow-md shadow-indigo-600/10">
              <Users size={20} className="stroke-[2.5]" />
            </div>
          </div>

          {/* On-Role Staff */}
          <div className="bg-gradient-to-br from-orange-200 to-white border border-orange-100 rounded-2xl shadow-md py-3 px-5 flex items-start justify-between transition-all duration-300 hover:translate-y-[-2px] hover:shadow-lg">
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-orange-950 uppercase tracking-widest block">On Role Staff</span>
              <h3 className="text-[30px] font-semibold text-slate-950 tracking-tight">
                {employees.filter(e => e.employment_type === 'on role' || e.employment_type === 'on_role' || !e.employment_type).length}
              </h3>
            </div>
            <div className="p-3 bg-orange-600 rounded-xl text-white shadow-md shadow-orange-600/10">
              <Briefcase size={20} className="stroke-[2.5]" />
            </div>
          </div>

          {/* Active Engineers */}
          <div className="bg-gradient-to-br from-emerald-100 to-white border border-emerald-100 rounded-2xl shadow-md py-3 px-5 flex items-start justify-between transition-all duration-300 hover:translate-y-[-2px] hover:shadow-lg">
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-emerald-950 uppercase tracking-widest block">Active Engineers</span>
              <h3 className="text-[30px] font-semibold text-slate-950 tracking-tight">
                {employees.filter(e => e.role === 'team_member' && e.status === 'active').length}
              </h3>
            </div>
            <div className="p-3 bg-emerald-600 rounded-xl text-white shadow-md shadow-emerald-600/10">
              <UserPlus size={20} className="stroke-[2.5]" />
            </div>
          </div>

          {/* Leadership & Admins */}
          <div className="bg-gradient-to-br from-violet-200 to-white border border-violet-100 rounded-2xl shadow-md py-3 px-5 flex items-start justify-between transition-all duration-300 hover:translate-y-[-2px] hover:shadow-lg">
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-violet-900 uppercase tracking-widest block">Admins & Heads</span>
              <h3 className="text-[30px] font-semibold text-slate-950 tracking-tight">
                {employees.filter(e => e.role === 'admin' || e.role === 'project_head').length}
              </h3>
            </div>
            <div className="p-3 bg-violet-600 rounded-xl text-white shadow-md shadow-violet-600/10">
              <Shield size={20} className="stroke-[2.5]" />
            </div>
          </div>
        </div>
      )}

      {/* EMPLOYEE DIRECTORY TAB */}
      {activeTab === 'directory' && (
      <>
      {/* SEARCH AND FILTERS BAR */}
      <div className="rounded-2xl space-y-3 md:space-y-0 md:flex md:items-center md:justify-between gap-4 animate-fade-in-fast">
        
        {/* Left Side: Search Keyword */}
        <div className="flex items-center bg-white border border-slate-400 rounded-xl px-3.5 py-2.5 shadow-2xs flex-1 max-w-md">
          <Search size={18} className="text-slate-700 mr-2.5 shrink-0" />
          <input 
            type="text" 
            placeholder="Search by name, email, designation..." 
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            className="w-full bg-transparent text-[14px] text-slate-950 focus:outline-none placeholder:text-slate-500 font-medium border-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => { setSearchTerm(''); setCurrentPage(1); }}
              className="text-slate-500 hover:text-slate-950 p-0.5 rounded-full hover:bg-slate-200 transition-colors cursor-pointer shrink-0 ml-1.5"
              title="Clear search"
            >
              <X size={16} className="stroke-[2.5]" />
            </button>
          )}
        </div>

        {/* Right Side: Joining Date Range Filters & Clear Button */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-400 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-slate-950 shadow-2xs">
            <span className="text-slate-700 font-medium">Joined From:</span>
            <input 
              type="date"
              value={filterStartDate}
              onChange={(e) => { setFilterStartDate(e.target.value); setCurrentPage(1); }}
              className="bg-transparent border-none text-[13.5px] font-semibold text-slate-950 focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 bg-white border border-slate-400 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-slate-950 shadow-2xs">
            <span className="text-slate-700 font-medium">To:</span>
            <input 
              type="date"
              value={filterEndDate}
              onChange={(e) => { setFilterEndDate(e.target.value); setCurrentPage(1); }}
              className="bg-transparent border-none text-[13.5px] font-semibold text-slate-950 focus:outline-none cursor-pointer"
            />
          </div>

          {(searchTerm || filterStartDate || filterEndDate) && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-950 border border-slate-400 rounded-xl text-[13px] font-semibold transition-all cursor-pointer shadow-2xs active:scale-95"
            >
              <FilterX size={15} />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const headers = [
                { label: 'S.No.', key: 'sno' },
                { label: 'Employee Name', key: 'name' },
                { label: 'Email ID', key: 'email' },
                { label: 'Phone Number', key: 'phone' },
                { label: 'Department', key: 'department' },
                { label: 'Designation', key: 'designation' },
                { label: 'Role', key: 'role' },
                { label: 'Employment Type', key: 'employment_type' },
                { label: 'Gender', key: 'gender' },
                { label: 'Date of Birth', key: 'dob' },
                { label: 'Date of Joining', key: 'doj' },
                { label: 'Status', key: 'status' },
                { label: 'Address', key: 'address' }
              ];
              const rows = filteredEmployees.map((emp, idx) => ({
                sno: idx + 1,
                name: emp.full_name || '',
                email: emp.email || '',
                phone: emp.phone || '--',
                department: emp.department || '--',
                designation: emp.designation || '--',
                role: (emp.role || 'member').replace('_', ' '),
                employment_type: emp.employment_type || 'On Role',
                gender: emp.gender || '--',
                dob: emp.dob ? formatDateToDMY(emp.dob) : '--',
                doj: emp.date_of_joining ? formatDateToDMY(emp.date_of_joining) : '--',
                status: emp.status || 'Active',
                address: emp.address || '--'
              }));
              exportToCSV({
                filename: 'employee_directory.xlsx',
                sheetName: 'Employee Directory',
                title: 'Organization Employee Directory',
                headers,
                rows
              });
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-emerald-50 text-slate-900 border border-slate-400 hover:border-emerald-500 rounded-xl text-[13px] font-semibold cursor-pointer shadow-2xs active:scale-95 transition-all"
            title="Export Employee Directory to Excel"
          >
            <FileSpreadsheet size={15} className="text-emerald-600" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* TABLE VIEW */}
      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : (
        <div className="bg-white rounded-[20px] overflow-hidden shadow-md">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#3715ca] text-white">
                  <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 w-16">S.No.</th>
                  <th className="px-4 py-3.5 text-[13px] font-semibold text-left border border-slate-300 min-w-[190px]">Employee Name</th>
                  <th className="px-4 py-3.5 text-[13px] font-semibold text-left border border-slate-300 min-w-[180px]">Email ID</th>
                  <th className="px-4 py-3.5 text-[13px] font-semibold text-left border border-slate-300 min-w-[150px]">Designation</th>
                  <th className="px-4 py-3.5 text-[13px] font-semibold text-left border border-slate-300 whitespace-nowrap min-w-[130px]">Date of Joining</th>
                  <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 min-w-[170px]">Documents</th>
                  <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 text-slate-950 font-medium">
                {currentEmployees.map((employee, index) => {
                  const empInitials = employee.full_name ? employee.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'E';
                  return (
                    <tr key={employee.id} className="hover:bg-slate-50 transition-colors text-slate-950">
                      <td className="px-4 py-3.5 text-[13px] font-normal text-slate-900 border border-slate-300 text-center">
                        {indexOfFirstItem + index + 1}
                      </td>
                      <td className="px-4 py-3.5 border border-slate-300">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-orange-100 text-orange-700 border border-orange-200 flex items-center justify-center font-medium text-[12px]">
                            {empInitials}
                          </div>
                          <div>
                            <span className="block text-[14px] font-medium text-slate-950 leading-tight">{employee.full_name}</span>
                            <span className="inline-block text-[10px] font-medium uppercase px-2 py-0.5 bg-slate-100 border border-slate-300 rounded mt-1.5 text-slate-900">
                              {employee.employment_type || 'on role'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-slate-900 border border-slate-300">
                        {employee.email}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-slate-900 border border-slate-300">
                        {employee.designation || 'Unspecified'}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-slate-900 border border-slate-300 whitespace-nowrap">
                        {formatDateToDMY(employee.joins_date)}
                      </td>
                      <td className="px-4 py-3.5 border border-slate-300 text-center">
                        {employee.documents && employee.documents.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => openDocsModal(employee)}
                            className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 hover:text-orange-900 border border-orange-300 rounded-lg text-[12px] font-medium shadow-xs transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                            title={`View ${employee.documents.length} document(s)`}
                          >
                            <FileText size={14} className="text-orange-600" />
                            <span>View Documents</span>
                            <span className="px-1.5 py-0.2 bg-orange-200/90 text-orange-950 rounded-full text-[10px] font-medium">
                              {employee.documents.length}
                            </span>
                          </button>
                        ) : (
                          <div className="flex justify-center">
                            <span className="inline-flex items-center gap-1.5 text-slate-900 text-[12px] font-medium px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200/80">
                              <FileText size={13} className="text-slate-900" />
                              No documents
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 border border-slate-300">
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={() => openEditModal(employee)}
                            className="inline-flex items-center justify-center p-1.5 border border-amber-300 hover:bg-amber-50 text-amber-700 rounded-lg cursor-pointer transition-colors"
                            title="View / Edit Profile"
                          >
                            <Edit size={13} />
                          </button>
                          {employee.email !== 'admin@saas.com' && (
                            <button
                              onClick={() => handleDeleteEmployee(employee.id)}
                              className="inline-flex items-center justify-center p-1.5 border border-red-300 hover:bg-red-50 text-red-700 rounded-lg cursor-pointer transition-colors"
                              title="Delete Employee"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan="7" className="border border-slate-300 p-8 text-center text-slate-900 italic text-[13px] font-medium">No matching employee records found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 bg-slate-100 border-t border-slate-400 sm:px-6">
              <div>
                <p className="text-xs text-slate-950 font-medium">
                  Showing <span className="font-semibold">{indexOfFirstItem + 1}</span> to <span className="font-semibold">{Math.min(indexOfLastItem, filteredEmployees.length)}</span> of <span className="font-semibold">{filteredEmployees.length}</span> results
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 bg-white border border-slate-400 rounded text-xs font-semibold text-slate-950 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Prev
                </button>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 bg-white border border-slate-400 rounded text-xs font-semibold text-slate-950 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </>
      )}

      {/* 2. LEAVE MANAGEMENT TAB */}
      {activeTab === 'leaves' && (
        <div className="space-y-4 animate-fade-in-fast">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-300 rounded-2xl p-4 shadow-sm">
            <div>
              <h3 className="text-[17px] font-semibold text-slate-950">Employee Leave Applications</h3>
              <p className="text-[12px] text-slate-900 font-normal">Review leave requests, reason justifications, and authorize approvals</p>
            </div>
            <button
              onClick={() => setIsLeaveModalOpen(true)}
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-[13px] font-medium cursor-pointer"
            >
              <Plus size={15} />
              <span>New Leave Request</span>
            </button>
          </div>

          <div className="bg-white rounded-[20px] overflow-hidden shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#3715ca] text-white">
                    <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 w-16">S.No.</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[180px]">Employee</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 w-28">Type</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[120px] whitespace-nowrap">From Date</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[120px] whitespace-nowrap">To Date</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 w-24 whitespace-nowrap">Days</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[200px]">Reason</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 w-28">Status</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[150px]">Reviewed By</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[180px]">Remarks / Notes</th>
                    <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 w-32 sticky right-0 z-10 bg-[#3715ca] shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.18)]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRecords.map((leave, idx) => (
                    <tr key={leave.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 text-[13px] font-normal text-slate-900 border border-slate-300 text-center">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 border border-slate-300">
                        <span className="block text-[14px] font-medium text-slate-950">{leave.user?.full_name || 'Employee'}</span>
                        <span className="block text-[11px] font-normal text-slate-900">{leave.user?.department || 'Staff'} &bull; <span className="capitalize">{leave.user?.role?.replace('_', ' ') || 'Member'}</span></span>
                      </td>
                      <td className="px-4 py-3 border border-slate-300">
                        <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 text-slate-950 rounded-md text-[11.5px] font-medium uppercase">
                          {leave.leave_type?.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal whitespace-nowrap">
                        {formatDateToDMY(leave.start_date)}
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal whitespace-nowrap">
                        {formatDateToDMY(leave.end_date)}
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-medium text-center whitespace-nowrap">
                        {leave.days} day{leave.days > 1 ? 's' : ''}
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-[13px] font-normal text-slate-950">
                        {leave.reason}
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-medium uppercase ${
                          leave.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                            : leave.status === 'rejected'
                            ? 'bg-red-100 text-red-950 border border-red-300'
                            : 'bg-amber-100 text-amber-950 border border-amber-300'
                        }`}>
                          {leave.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal">
                        {leave.reviewer?.full_name ? (
                          <div>
                            <span className="font-semibold text-slate-950 block">{leave.reviewer.full_name}</span>
                            <span className="text-[10.5px] text-slate-700 capitalize">({leave.reviewer.role?.replace('_', ' ') || 'Admin'})</span>
                          </div>
                        ) : leave.status !== 'pending' ? (
                          <span className="text-slate-700 italic text-[11.5px]">Admin Action</span>
                        ) : (
                          <span className="text-amber-800 text-[11px] font-semibold italic">Awaiting Review</span>
                        )}
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-[12.5px] font-normal text-slate-950 max-w-[220px]">
                        {leave.remarks ? (
                          <div className="relative group">
                            <div className="p-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-950 text-[12px] leading-tight cursor-default">
                              <span className="font-semibold text-slate-900 text-[10.5px] block uppercase tracking-wider mb-0.5">Reviewer Note:</span>
                              <span className="block truncate">{leave.remarks}</span>
                            </div>
                            <div className="pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 p-3 rounded-xl bg-slate-900 text-white text-[12px] leading-relaxed shadow-xl">
                              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300 mb-1">Reviewer Note</span>
                              <p className="whitespace-normal break-words">{leave.remarks}</p>
                              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-700 italic text-[11.5px]">No remarks added</span>
                        )}
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-center sticky right-0 z-10 bg-white shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                        {leave.status === 'pending' ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openLeaveReviewModal(leave, 'approved')}
                              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg cursor-pointer flex items-center gap-1 text-[12px] font-medium transition-colors"
                              title="Approve Leave"
                            >
                              <CheckCircle2 size={15} />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openLeaveReviewModal(leave, 'rejected')}
                              className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-800 border border-red-300 rounded-lg cursor-pointer flex items-center gap-1 text-[12px] font-medium transition-colors"
                              title="Reject Leave"
                            >
                              <XCircle size={15} />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-900 font-medium">Completed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {leaveRecords.length === 0 && (
                    <tr>
                      <td colSpan="11" className="border border-slate-300 p-8 text-center text-slate-900 italic text-[13px] font-medium">
                        No leave applications on record.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. EMPLOYEE REPORTS TAB */}
      {activeTab === 'timesheets' && (() => {
        const parseTimeToMinutes = (t) => {
          if (!t || t === '--') return null;
          const match = String(t).trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/i);
          if (!match) return null;
          let h = parseInt(match[1], 10);
          const m = parseInt(match[2], 10);
          const meridiem = match[3] ? match[3].toLowerCase() : null;
          if (meridiem === 'pm' && h < 12) h += 12;
          if (meridiem === 'am' && h === 12) h = 0;
          return h * 60 + m;
        };

        const calcAttendanceHours = (a) => {
          if (!a) return 0;
          let totalMins = 0;
          const mIn = parseTimeToMinutes(a.morning_in || a.check_in);
          const mOut = parseTimeToMinutes(a.morning_out);
          if (mIn !== null && mOut !== null && mOut > mIn) totalMins += mOut - mIn;
          const aIn = parseTimeToMinutes(a.afternoon_in);
          const aOut = parseTimeToMinutes(a.afternoon_out);
          if (aIn !== null && aOut !== null && aOut > aIn) totalMins += aOut - aIn;
          return Number((totalMins / 60).toFixed(2));
        };

        // Build a set of (userId, date) keys that already have a task report
        const reportKeys = new Set(
          employeeReports.map(rep => {
            const rUserId = String(rep.submitted_by || rep.user?.id || '');
            const rDateStr = rep.created_at ? rep.created_at.split('T')[0] : '';
            return `${rUserId}__${rDateStr}`;
          })
        );

        // Add attendance-only entries where no task report was submitted
        const attendanceOnlyRows = attendanceRecords
          .filter(a => {
            const aUserId = String(a.user_id || a.user?._id || a.user?.id || '');
            const aDateStr = a.date ? (a.date.includes('T') ? a.date.split('T')[0] : a.date) : '';
            return aUserId && aDateStr && !reportKeys.has(`${aUserId}__${aDateStr}`);
          })
          .map(a => {
            const aUserId = String(a.user_id || a.user?._id || a.user?.id || '');
            const aDateStr = a.date ? (a.date.includes('T') ? a.date.split('T')[0] : a.date) : '';
            const emp = employees.find(e => String(e.id || e._id) === aUserId);
            return {
              id: `att-${a.id || a._id || `${aUserId}-${aDateStr}`}`,
              isAttendanceOnly: true,
              created_at: aDateStr ? `${aDateStr}T00:00:00.000Z` : '',
              submitted_by: aUserId,
              hours_spent: a.hours_worked || a.total_hours || calcAttendanceHours(a),
              progress: null,
              content: '',
              task: null,
              user: emp || a.user || null,
              _attendance: a
            };
          });

        const combinedReports = [...employeeReports, ...attendanceOnlyRows].sort((a, b) => {
          const dA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const dB = b.created_at ? new Date(b.created_at).getTime() : 0;
          return dB - dA;
        });

        // Filter daily reports by search, date, and user
        const filteredReports = combinedReports.filter(rep => {
          const empName = rep.user?.full_name?.toLowerCase() || '';
          const taskName = rep.task?.title?.toLowerCase() || '';
          const projName = rep.task?.project?.name?.toLowerCase() || '';
          const content = rep.content?.toLowerCase() || '';
          const s = reportSearchTerm.toLowerCase();

          const matchesSearch = !s || empName.includes(s) || taskName.includes(s) || projName.includes(s) || content.includes(s);
          if (!matchesSearch) return false;

          if (reportFilterDate) {
            const repDate = rep.created_at ? rep.created_at.split('T')[0] : '';
            if (repDate !== reportFilterDate) return false;
          }

          if (reportFilterUser !== 'all') {
            if (String(rep.submitted_by) !== String(reportFilterUser)) return false;
          }

          return true;
        });

        // Pagination for employee reports
        const totalReportPages = Math.ceil(filteredReports.length / reportsPerPage) || 1;
        const currentReportPage = Math.min(reportsCurrentPage, totalReportPages);
        const reportStartIndex = (currentReportPage - 1) * reportsPerPage;
        const currentReports = filteredReports.slice(reportStartIndex, reportStartIndex + reportsPerPage);

        return (
          <div className="space-y-4 animate-fade-in-fast">
            {/* Top Toolbar / Filter Header */}
            <div className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-950">Employee Daily Work Reports</h3>
                  <p className="text-[12px] text-slate-900 font-normal">Daily activity submissions with task details, project allocation, and hours worked</p>
                </div>
                
                {/* Export & Refresh Quick Actions */}
                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const headers = [
                        { label: 'S.No', key: 'sno' },
                        { label: 'Date', key: 'date' },
                        { label: 'Employee Name', key: 'name' },
                        { label: 'Designation / Dept', key: 'dept' },
                        { label: 'Morning In/Out', key: 'morning_io' },
                        { label: 'Afternoon In/Out', key: 'afternoon_io' },
                        { label: 'Total Hours Worked', key: 'hours' },
                        { label: 'Project Name', key: 'project' },
                        { label: 'Task Name', key: 'task' },
                        { label: 'Report Put / Content', key: 'report' },
                        { label: 'Progress (%)', key: 'progress' }
                      ];
                      const rows = filteredReports.map((r, idx) => {
                        const repDateStr = r.created_at ? r.created_at.split('T')[0] : '';
                        const att = r._attendance || attendanceRecords.find(a => {
                          const aUserId = String(a.user_id || a.user?._id || a.user?.id || '');
                          const rUserId = String(r.submitted_by || r.user?.id || '');
                          if (aUserId !== rUserId) return false;
                          const aDateStr = a.date ? (a.date.includes('T') ? a.date.split('T')[0] : a.date) : '';
                          return aDateStr === repDateStr;
                        });
                        const mIn = att?.morning_in || att?.check_in || '--';
                        const mOut = att?.morning_out || '--';
                        const aIn = att?.afternoon_in || '--';
                        const aOut = att?.afternoon_out || '--';

                        return {
                          sno: idx + 1,
                          date: formatDateToDMY(r.created_at),
                          name: r.user?.full_name || 'Staff Member',
                          dept: `${r.user?.designation || 'Staff'} - ${r.user?.department || 'General'}`,
                          morning_io: `In: ${mIn} | Out: ${mOut}`,
                          afternoon_io: `In: ${aIn} | Out: ${aOut}`,
                          hours: `${calcAttendanceHours(att)} hrs`,
                          project: r.isAttendanceOnly ? '-' : (r.task?.project?.name || 'General Project'),
                          task: r.isAttendanceOnly || !r.task?.title ? '-' : r.task.title,
                          report: r.isAttendanceOnly ? '-' : (r.content || ''),
                          progress: r.isAttendanceOnly ? '-' : `${r.progress || 0}%`
                        };
                      });
                      exportToCSV({
                        filename: 'employee_daily_reports.xlsx',
                        sheetName: 'Daily Reports',
                        title: 'Employee Daily Work Reports',
                        headers,
                        rows
                      });
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 rounded-xl text-[12px] font-semibold cursor-pointer shadow-xs active:scale-95"
                    title="Export Filtered Reports to Excel"
                  >
                    <FileSpreadsheet size={13} className="text-emerald-600" />
                    <span>Export Excel</span>
                  </button>

                  <button
                    onClick={() => { fetchEmployeeReports(); fetchAttendance(); }}
                    className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-[12px] font-medium text-slate-950 hover:bg-slate-50 cursor-pointer shadow-xs"
                    title="Refresh Reports"
                  >
                    Refresh
                  </button>
                </div>
              </div>

              {/* Filter controls row */}
              <div className="flex items-center gap-3 flex-wrap pt-3 border-t border-slate-200">
                {/* Search */}
                <div className="flex items-center bg-white border border-slate-300 focus-within:border-orange-500 focus-within:ring-1 focus-within:ring-orange-500 rounded-xl px-3.5 py-2 flex-1 min-w-[240px] transition-colors">
                  <Search size={16} className="text-slate-500 mr-2.5 shrink-0" />
                  <input
                    type="text"
                    placeholder="Search by employee, task, project, report..."
                    value={reportSearchTerm}
                    onChange={(e) => { setReportSearchTerm(e.target.value); setReportsCurrentPage(1); }}
                    className="w-full bg-transparent text-[13.5px] text-slate-950 focus:outline-none placeholder:text-slate-500 font-medium border-none"
                  />
                  {reportSearchTerm && (
                    <button
                      type="button"
                      onClick={() => { setReportSearchTerm(''); setReportsCurrentPage(1); }}
                      className="text-slate-500 hover:text-slate-950 p-0.5 rounded-full hover:bg-slate-200 transition-colors cursor-pointer shrink-0 ml-1.5"
                      title="Clear search"
                    >
                      <X size={16} className="stroke-[2.5]" />
                    </button>
                  )}
                </div>

                {/* Date Filter */}
                <div className="flex items-center gap-2 bg-white border border-slate-300 focus-within:border-orange-500 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-slate-950 transition-colors">
                  <span className="text-slate-700 font-medium">Date:</span>
                  <input
                    type="date"
                    value={reportFilterDate}
                    onChange={(e) => { setReportFilterDate(e.target.value); setReportsCurrentPage(1); }}
                    className="bg-transparent border-none text-[13.5px] font-semibold text-slate-950 focus:outline-none cursor-pointer"
                    title="Filter by report date"
                  />
                </div>

                {/* Employee Filter */}
                <div className="flex items-center gap-2 bg-white border border-slate-300 focus-within:border-orange-500 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-slate-950 transition-colors">
                  <span className="text-slate-700 font-medium">Employee:</span>
                  <select
                    value={reportFilterUser}
                    onChange={(e) => { setReportFilterUser(e.target.value); setReportsCurrentPage(1); }}
                    style={{ border: 'none', boxShadow: 'none', padding: 0, background: 'transparent' }}
                    className="bg-transparent border-0 text-[13.5px] font-semibold text-slate-950 focus:outline-none focus:ring-0 cursor-pointer max-w-[170px]"
                  >
                    <option value="all">All Members</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                    ))}
                  </select>
                </div>

                {(reportSearchTerm || reportFilterDate || reportFilterUser !== 'all') && (
                  <button
                    onClick={() => { setReportSearchTerm(''); setReportFilterDate(''); setReportFilterUser('all'); setReportsCurrentPage(1); }}
                    className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[13px] font-medium border border-slate-400 cursor-pointer transition-colors shadow-2xs"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </div>

            {/* Daily Reports Table */}
            {reportsLoading ? (
              <div className="flex items-center justify-center h-48 bg-white rounded-2xl border border-slate-300">
                <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-orange-500"></div>
              </div>
            ) : (
              <div className="bg-white rounded-[20px] overflow-hidden shadow-md">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#3715ca] text-white">
                        <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 w-16">S.No.</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 w-32">Date</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[190px]">Employee Name</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[170px]">Role / Dept</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[165px]">Morning (In / Out)</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[165px]">Afternoon (In / Out)</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold text-center border border-slate-300 min-w-[115px] whitespace-nowrap">Total Hrs Worked</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[170px]">Project Name</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[200px]">Task Name</th>
                        <th className="px-4 py-3.5 text-[13px] font-semibold border border-slate-300 min-w-[260px]">Report Put</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentReports.map((report, idx) => {
                        const repDateStr = report.created_at ? report.created_at.split('T')[0] : '';
                        const att = report._attendance || attendanceRecords.find(a => {
                          const aUserId = String(a.user_id || a.user?._id || a.user?.id || '');
                          const rUserId = String(report.submitted_by || report.user?.id || '');
                          if (aUserId !== rUserId) return false;
                          const aDateStr = a.date ? (a.date.includes('T') ? a.date.split('T')[0] : a.date) : '';
                          return aDateStr === repDateStr;
                        });
                        const mIn = att?.morning_in || att?.check_in || '--';
                        const mOut = att?.morning_out || '--';
                        const aIn = att?.afternoon_in || '--';
                        const aOut = att?.afternoon_out || '--';

                        return (
                        <tr key={report.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3 text-[13px] font-normal text-slate-900 border border-slate-300 text-center">
                            {reportStartIndex + idx + 1}
                          </td>
                          <td className="px-4 py-3 border border-slate-300 text-[13px] font-medium text-slate-950 whitespace-nowrap">
                            <span>{formatDateToDMY(report.created_at)}</span>
                          </td>
                          <td className="px-4 py-3 border border-slate-300">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-300 text-slate-900 flex items-center justify-center font-semibold text-[12px] shrink-0">
                                {report.user?.full_name ? report.user.full_name.substring(0, 2).toUpperCase() : 'EM'}
                              </div>
                              <div>
                                <span className="block text-[13.5px] font-semibold text-slate-950">
                                  {report.user?.full_name || 'Employee Member'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 border border-slate-300 text-[12.5px] font-medium text-slate-700 whitespace-nowrap">
                            {report.user?.department || 'Staff'} &bull; <span className="capitalize">{report.user?.role?.replace('_', ' ') || 'Member'}</span>
                          </td>
                          <td className="px-4 py-3 border border-slate-300 text-[12px]">
                            <div className="flex items-center gap-1 font-semibold text-slate-950">
                              <span className="text-emerald-700 font-semibold">In:</span> {mIn}
                            </div>
                            <div className="flex items-center gap-1 text-slate-700 font-medium mt-0.5">
                              <span className="text-amber-700 font-semibold">Out:</span> {mOut}
                            </div>
                          </td>
                          <td className="px-4 py-3 border border-slate-300 text-[12px]">
                            <div className="flex items-center gap-1 font-semibold text-slate-950">
                              <span className="text-indigo-700 font-semibold">In:</span> {aIn}
                            </div>
                            <div className="flex items-center gap-1 text-slate-700 font-medium mt-0.5">
                              <span className="text-rose-700 font-semibold">Out:</span> {aOut}
                            </div>
                          </td>
                          <td className="px-4 py-3 border border-slate-300 text-center whitespace-nowrap">
                            <span className="text-[13px] font-semibold text-slate-950">
                              {calcAttendanceHours(att)} hrs
                            </span>
                          </td>
                          <td className="px-4 py-3 border border-slate-300 text-[13px] font-medium text-slate-950">
                            {report.isAttendanceOnly ? (
                              <span className="text-slate-500 font-semibold">-</span>
                            ) : report.task?.project?.name ? (
                              <span className="font-semibold text-indigo-950">{report.task.project.name}</span>
                            ) : (
                              <span className="text-slate-600 italic text-[12px]">General / Internal Workspace</span>
                            )}
                          </td>
                          <td className="px-4 py-3 border border-slate-300">
                            {report.isAttendanceOnly || !report.task?.title ? (
                              <span className="text-slate-500 font-semibold">-</span>
                            ) : (
                              <>
                                <span className="block text-[13px] font-semibold text-slate-950">
                                  {report.task.title}
                                </span>
                                {report.progress !== undefined && report.progress !== null && (
                                  <div className="flex items-center gap-2 mt-1">
                                    <div className="w-20 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                      <div
                                        className="bg-emerald-600 h-full rounded-full"
                                        style={{ width: `${Math.min(100, Math.max(0, report.progress))}%` }}
                                      />
                                    </div>
                                    <span className="text-[10.5px] text-slate-700 font-semibold">{report.progress}%</span>
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                          <td className="px-4 py-3 border border-slate-300 text-[12.5px] font-normal text-slate-950">
                            {report.isAttendanceOnly ? (
                              <span className="text-slate-500 font-semibold">-</span>
                            ) : (
                              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl leading-relaxed">
                                {report.content ? (
                                  <p className="whitespace-pre-line text-slate-900">{report.content}</p>
                                ) : (
                                  <span className="text-slate-500 italic text-[11.5px]">No written report description recorded</span>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                        );
                      })}
                      {filteredReports.length === 0 && (
                        <tr>
                          <td colSpan="11" className="border border-slate-300 p-8 text-center text-slate-900 italic text-[13px] font-medium">
                            No employee daily reports recorded under the current criteria.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* PAGINATION CONTROLS */}
                {filteredReports.length > 0 && (
                  <div className="p-4 border-t border-slate-300 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-[12.5px] font-medium text-slate-900">
                      Showing {reportStartIndex + 1} to {Math.min(reportStartIndex + reportsPerPage, filteredReports.length)} of {filteredReports.length} reports
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReportsCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentReportPage === 1}
                        className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-all ${
                          currentReportPage === 1
                            ? 'border-slate-200 text-slate-400 cursor-not-allowed bg-slate-50'
                            : 'border-slate-300 text-slate-900 hover:bg-slate-100 cursor-pointer'
                        }`}
                      >
                        Previous
                      </button>

                      {Array.from({ length: totalReportPages }, (_, i) => i + 1).map(pageNo => (
                        <button
                          key={pageNo}
                          type="button"
                          onClick={() => setReportsCurrentPage(pageNo)}
                          className={`w-8 h-8 rounded-lg text-[12px] font-semibold transition-all cursor-pointer ${
                            currentReportPage === pageNo
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-white text-slate-900 hover:bg-slate-100 border border-slate-300'
                          }`}
                        >
                          {pageNo}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setReportsCurrentPage(p => Math.min(totalReportPages, p + 1))}
                        disabled={currentReportPage === totalReportPages}
                        className={`px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-all ${
                          currentReportPage === totalReportPages
                            ? 'border-slate-200 text-slate-400 cursor-not-allowed bg-slate-50'
                            : 'border-slate-300 text-slate-900 hover:bg-slate-100 cursor-pointer'
                        }`}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* MODAL FOR APPLYING LEAVE */}
      {isLeaveModalOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-slate-950/70 backdrop-blur-sm animate-fade-in font-sans">
          <div className="w-full max-w-md bg-white border border-slate-300 rounded-3xl shadow-2xl overflow-hidden text-slate-950 flex flex-col max-h-[90vh] animate-scale-up">
            
            {/* MODAL BANNER / HEADER (PINNED TOP) */}
            <div className="bg-gradient-to-r from-orange-100/90 via-white to-amber-100/80 border-b border-orange-200 px-5 sm:px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-600/30">
                  <Calendar size={20} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-950 leading-tight">Apply for Leave</h3>
                  <p className="text-[12px] text-slate-700 font-normal mt-0.5">
                    Submit formal leave request for approval
                  </p>
                </div>
              </div>

              {/* CLOSE BUTTON */}
              <button
                type="button"
                onClick={() => setIsLeaveModalOpen(false)}
                className="text-slate-900 hover:text-black bg-white hover:bg-orange-100 p-2 rounded-xl border border-slate-300 hover:border-orange-400 transition-all cursor-pointer shadow-2xs"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 flex-1 min-h-0 overflow-y-auto">
            <form onSubmit={handleSubmitLeave} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Select Employee</label>
                <select
                  required
                  value={leaveUserId}
                  onChange={(e) => setLeaveUserId(e.target.value)}
                  className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                >
                  <option value="">-- Choose employee --</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.department})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Request Category</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                >
                  <option value="casual">Casual Leave</option>
                  <option value="sick">Sick Leave</option>
                  <option value="permission">Official Permission / Short Leave</option>
                  <option value="half_day">Half Day Leave</option>
                  <option value="earned">Earned Leave</option>
                  <option value="unpaid">Unpaid Leave</option>
                  <option value="emergency">Emergency Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-900 mb-1">From Date</label>
                  <input
                    type="date"
                    required
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[12.5px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-900 mb-1">To Date</label>
                  <input
                    type="date"
                    required
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[12.5px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Total Days</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={leaveDays}
                  onChange={(e) => setLeaveDays(e.target.value)}
                  className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Reason for Absence</label>
                <textarea
                  rows="2"
                  required
                  placeholder="Specify brief reason..."
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-900 rounded-xl text-[12.5px] font-semibold border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12.5px] font-semibold shadow-md shadow-orange-600/20 cursor-pointer flex items-center gap-1.5"
                >
                  {submittingLeave && <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-white"></div>}
                  <span>Submit Application</span>
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>

      {/* COMBINED VIEW / EDIT & DOCUMENT MANAGEMENT MODAL */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-fade-in-fast">
          <div className="w-full max-w-3xl bg-white border border-slate-400 rounded-2xl shadow-2xl flex flex-col h-[90vh] text-slate-950 relative overflow-hidden animate-scale-up">
            
            {/* CLOSE BUTTON TOP RIGHT */}
            <button 
              onClick={() => { setIsFormModalOpen(false); resetForm(); }}
              className="absolute top-4 right-4 z-10 text-slate-900 hover:text-black bg-slate-50 hover:bg-slate-100 p-1.5 rounded-lg border border-slate-300 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            <form onSubmit={handleCreateOrUpdateEmployee} className="flex flex-col h-full overflow-hidden">
              {/* SCROLLABLE CONTENT AREA */}
              <div className="flex-1 overflow-y-auto">
                {/* PROFILE & ORGANIZATIONAL DETAILS */}
                <div className="p-6 space-y-4">
                  <div>
                    <h3 className="text-[18px] font-semibold text-orange-600">
                      {isEditing ? 'Manage Employee Profile' : 'Add New Organization Employee'}
                    </h3>
                    <p className="text-[12px] text-slate-900">Fill in background profile, role controls and credentials</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">
                        {isEditing ? 'Change Password (optional)' : 'Password'}
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required={!isEditing}
                          placeholder={isEditing ? 'Leave blank to keep same' : 'e.g. member123'}
                          value={passwordHash}
                          onChange={(e) => setPasswordHash(e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 pr-10 text-slate-950 text-[13px] font-medium focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(prev => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 cursor-pointer"
                          title={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Platform Role</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      >
                        <option value="admin">Admin</option>
                        <option value="project_head">Project Head</option>
                        <option value="team_member">Team Member</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Department</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Engineering"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Designation</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Developer"
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Phone Number</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-1.5 text-slate-950 text-[12px] font-medium focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Gender</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Status</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Date of Joining</label>
                      <input
                        type="date"
                        required
                        value={joinsDate}
                        onChange={(e) => setJoinsDate(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-1.5 text-slate-950 text-[12px] font-medium focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-900 mb-1">Employment Type</label>
                      <select
                        value={employmentType}
                        onChange={(e) => setEmploymentType(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-full px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                      >
                        <option value="internship" disabled={isInternshipDisabled}>Internship {isInternshipDisabled ? '(Disabled - Staff Guard)' : ''}</option>
                        <option value="on role">On Role</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-900 mb-1">Residential Address</label>
                    <textarea
                      rows="2"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-2xl px-4 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                    />
                  </div>

                  {/* DOCUMENT DEPOSIT BOX */}
                  <div className="border-t border-slate-300 pt-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <h4 className="text-[13px] font-semibold text-orange-600 uppercase tracking-wider">Deposited Documents</h4>
                    </div>

                    {/* NEW DOCUMENT INPUT */}
                    <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-medium text-slate-900 mb-1 uppercase">Document Label</label>
                          <input
                            type="text"
                            placeholder="e.g. Pan Card, Offer Letter, Resume"
                            value={newDocLabel}
                            onChange={(e) => setNewDocLabel(e.target.value)}
                            className="w-full bg-white border border-slate-300 rounded-full px-3.5 py-1.5 text-slate-950 text-[12px] font-medium focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium text-slate-900 mb-1 uppercase">Select File (.pdf, images)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg"
                              id="hr-doc-picker"
                              onChange={handleUploadNewDoc}
                              className="hidden"
                            />
                            <label htmlFor="hr-doc-picker" className="bg-white border border-slate-300 text-slate-950 hover:bg-slate-50 px-3.5 py-1.5 rounded-full cursor-pointer text-[12px] font-medium shadow-sm inline-flex items-center gap-1.5 transition-colors">
                              <Upload size={14} />
                              <span>{uploadingDocName ? 'Replace File' : 'Choose File'}</span>
                            </label>
                            {uploadingDocName && (
                              <span className="text-[11px] text-slate-900 truncate max-w-[140px] font-semibold" title={uploadingDocName}>
                                {uploadingDocName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {newDocBase64 && (
                        <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-950 text-[12px] font-semibold animate-fade-in">
                          <span className="truncate mr-2">Selected: <strong className="font-semibold">{uploadingDocName}</strong></span>
                          <button
                            type="button"
                            onClick={handleDepositNewDoc}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full text-[11px] font-semibold shadow-xs cursor-pointer transition-colors shrink-0"
                          >
                            + Add to Documents List
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleDepositNewDoc}
                        className="w-full bg-slate-200 hover:bg-slate-300 text-slate-900 border border-slate-300 py-1.5 rounded-full text-[12px] font-semibold shadow-sm cursor-pointer transition-colors"
                      >
                        Add to Profile Documents
                      </button>
                    </div>

                    {/* DOCUMENTS LIST */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {formDocuments.map((doc, idx) => {
                        const displayName = doc.name || doc.label || 'Document';
                        const fileData = doc.file || doc.file_data || '';
                        const filename = doc.filename || doc.name || 'document';
                        return (
                          <div key={idx} className="bg-white border border-slate-300 rounded-xl p-3 flex justify-between items-center shadow-sm">
                            <div className="flex items-center gap-2 overflow-hidden mr-2">
                              <FileText size={16} className="text-orange-600 shrink-0" />
                              <div className="overflow-hidden">
                                <span className="block text-[12.5px] font-semibold text-slate-950 truncate leading-tight">{displayName}</span>
                                <span className="block text-[9.5px] text-slate-900 font-semibold truncate mt-0.5">{filename}</span>
                              </div>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              {fileData && (
                                <button
                                  type="button"
                                  onClick={() => openBase64File(fileData, filename)}
                                  className="p-1.5 bg-slate-50 border border-slate-300 hover:bg-slate-100 rounded text-slate-900 cursor-pointer"
                                  title="View / Preview Document"
                                >
                                  <Eye size={12} />
                                </button>
                              )}
                              {fileData && (
                                <button
                                  type="button"
                                  onClick={() => downloadFile(fileData, filename)}
                                  className="p-1.5 bg-slate-50 border border-slate-300 hover:bg-slate-100 rounded text-slate-900 cursor-pointer"
                                  title="Download Document"
                                >
                                  <Download size={12} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteFormDoc(idx)}
                                className="p-1.5 bg-red-50 border border-red-300 hover:bg-red-100 rounded text-red-700 cursor-pointer"
                                title="Delete Document"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {formDocuments.length === 0 && (
                        <div className="col-span-full py-6 text-center border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50">
                          <FileText size={24} className="mx-auto text-slate-900 mb-1" />
                          <p className="text-[12px] font-normal text-slate-900">No documents attached yet</p>
                          <p className="text-[11px] text-slate-900">Choose a file above and click "Add to Profile Documents" or save the profile.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* ACTION FOOTER */}
              <div className="flex justify-end gap-3 p-4 bg-white border-t border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => { setIsFormModalOpen(false); resetForm(); }}
                  className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-900 rounded-xl text-[13px] font-semibold border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[13px] font-semibold hover:scale-[1.02] active:scale-[0.98] transition-all shadow-md flex items-center justify-center gap-2"
                >
                  {saving && <div className="animate-spin rounded-full h-3.5 w-3.5 border-t-2 border-white"></div>}
                  <span>{isEditing ? 'Save Changes' : 'Create Profile'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* DOCUMENTS GRID VIEW MODAL */}
      {isDocsModalOpen && docsModalEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in-fast">
          <div className="w-full max-w-4xl bg-white border border-slate-400 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] text-slate-950 relative overflow-hidden animate-scale-up">
            
            {/* MODAL HEADER */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-100 border border-orange-200 flex items-center justify-center text-orange-600 shrink-0">
                  <FileText size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[17px] font-semibold text-slate-950 leading-tight">Employee Documents</h3>
                    <span className="px-2 py-0.5 bg-orange-100 text-orange-800 border border-orange-200 rounded-full text-[11px] font-semibold">
                      {docsModalEmployee.documents?.length || 0} Files
                    </span>
                  </div>
                  <p className="text-[12px] font-normal text-slate-900 mt-0.5">
                    {docsModalEmployee.full_name} &bull; {docsModalEmployee.designation || 'Staff'} ({docsModalEmployee.email})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddingDocInModal(!isAddingDocInModal)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12px] font-semibold shadow-sm transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Plus size={14} />
                  <span>{isAddingDocInModal ? 'Cancel Add' : 'Add Document'}</span>
                </button>
                <button 
                  type="button"
                  onClick={closeDocsModal}
                  className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-200 text-slate-900 hover:text-black cursor-pointer transition-colors"
                  title="Close modal"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* INLINE ADD NEW DOCUMENT PANEL */}
            {isAddingDocInModal && (
              <form onSubmit={handleModalAddNewDoc} className="p-4 bg-orange-50/70 border-b border-orange-200 animate-fade-in space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-orange-900 uppercase tracking-wide">Attach New Document</span>
                  <span className="text-[11px] text-slate-900">Select file and assign a label</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-900 mb-1">Document Label</label>
                    <input
                      type="text"
                      placeholder="e.g. Identity Proof, Certificate, Contract"
                      value={modalNewDocLabel}
                      onChange={(e) => setModalNewDocLabel(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-1.5 text-slate-950 text-[12px] font-medium focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-900 mb-1">Select File (.pdf, images)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        id="modal-add-doc-picker"
                        onChange={(e) => handleModalDocFileChange(e, false)}
                        className="hidden"
                      />
                      <label htmlFor="modal-add-doc-picker" className="bg-white border border-slate-300 text-slate-900 hover:bg-slate-100 px-3 py-1.5 rounded-xl cursor-pointer text-[12px] font-medium shadow-xs inline-flex items-center gap-1.5 transition-colors">
                        <Upload size={13} />
                        <span>{modalNewDocFilename ? 'Replace File' : 'Choose File'}</span>
                      </label>
                      {modalNewDocFilename && (
                        <span className="text-[11px] text-slate-900 font-semibold truncate max-w-[180px]" title={modalNewDocFilename}>
                          {modalNewDocFilename}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingDocInModal(false);
                      setModalNewDocLabel('');
                      setModalNewDocBase64('');
                      setModalNewDocFilename('');
                    }}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-900 rounded-xl text-[12px] font-semibold border border-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12px] font-semibold shadow-xs cursor-pointer transition-all hover:scale-[1.02]"
                  >
                    Upload & Save
                  </button>
                </div>
              </form>
            )}

            {/* GRID VIEW BODY */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              {isLoadingDocs ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="bg-white border border-slate-300 rounded-xl p-3.5 shadow-sm space-y-3 animate-pulse">
                      <div className="w-full h-32 rounded-lg bg-slate-200 flex items-center justify-center">
                        <FileText size={32} className="text-slate-300" />
                      </div>
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="h-4 bg-slate-300 rounded w-2/3"></div>
                          <div className="h-3.5 bg-slate-200 rounded w-8"></div>
                        </div>
                        <div className="h-3 bg-slate-200 rounded w-1/2"></div>
                      </div>
                      <div className="pt-3 border-t border-slate-200 flex items-center gap-1.5">
                        <div className="h-7 bg-slate-200 rounded-lg flex-1"></div>
                        <div className="w-7 h-7 bg-slate-200 rounded-lg"></div>
                        <div className="w-7 h-7 bg-slate-200 rounded-lg"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : docsModalEmployee.documents && docsModalEmployee.documents.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {docsModalEmployee.documents.map((doc, idx) => {
                    const docName = doc.name || doc.label || doc.filename || 'Document';
                    const docFile = doc.file || doc.file_data || '';
                    const docFilename = doc.filename || doc.name || 'document';
                    const isPdf = (docFile && docFile.startsWith('data:application/pdf')) || docFilename.toLowerCase().endsWith('.pdf');
                    const isImg = (docFile && docFile.startsWith('data:image')) || docFilename.match(/\.(png|jpe?g|webp|gif)$/i);

                    return (
                      <div
                        key={idx}
                        className="bg-white border border-slate-300 rounded-xl p-3.5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
                      >
                        {/* PREVIEW THUMBNAIL */}
                        <div>
                          <div 
                            onClick={() => openDetailDoc(doc, idx)}
                            className="w-full h-32 rounded-lg border border-slate-200 overflow-hidden mb-3 flex items-center justify-center cursor-pointer transition-colors group-hover:border-orange-300 relative bg-slate-100"
                            title="Click to view detailed preview"
                          >
                            {isImg && docFile ? (
                              <img src={docFile} alt={docName} className="w-full h-full object-cover" />
                            ) : isPdf ? (
                              <div className="flex flex-col items-center justify-center p-2 text-center bg-red-50 w-full h-full">
                                <FileText size={36} className="text-red-500 mb-1" />
                                <span className="text-[11px] font-semibold text-red-700 uppercase tracking-wider">PDF File</span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center p-2 text-center bg-orange-50 w-full h-full">
                                <FileText size={36} className="text-orange-500 mb-1" />
                                <span className="text-[11px] font-semibold text-orange-700 uppercase tracking-wider">Document</span>
                              </div>
                            )}

                            {/* HOVER OVERLAY */}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1.5 transition-opacity text-white text-[12px] font-semibold">
                              <Eye size={16} />
                              <span>Preview</span>
                            </div>
                          </div>

                          {/* INFO */}
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <h4 className="text-[13.5px] font-semibold text-slate-950 truncate" title={docName}>
                                {docName}
                              </h4>
                              <span className={`px-1.5 py-0.2 rounded text-[9.5px] font-semibold shrink-0 border ${
                                isPdf ? 'bg-red-50 text-red-700 border-red-200' : isImg ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-100 text-slate-900 border-slate-200'
                              }`}>
                                {isPdf ? 'PDF' : isImg ? 'IMG' : 'DOC'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-900 font-medium truncate" title={docFilename}>
                              {docFilename}
                            </p>
                          </div>
                        </div>

                        {/* ACTIONS */}
                        <div className="flex items-center gap-1.5 pt-3 mt-3 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => openDetailDoc(doc, idx)}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 rounded-lg text-[11.5px] font-semibold transition-colors cursor-pointer shadow-xs"
                            title="View detailed document"
                          >
                            <Eye size={13} />
                            <span>View</span>
                          </button>
                          {docFile && (
                            <button
                              type="button"
                              onClick={() => downloadFile(docFile, docFilename)}
                              className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-900 hover:text-slate-900 border border-slate-300 rounded-lg transition-colors cursor-pointer shadow-xs"
                              title="Download document"
                            >
                              <Download size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => startEditDoc(idx)}
                            className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-300 rounded-lg transition-colors cursor-pointer shadow-xs"
                            title="Update / Edit label & file"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(idx)}
                            className="p-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-300 rounded-lg transition-colors cursor-pointer shadow-xs"
                            title="Delete document"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-16 text-center border-2 border-dashed border-slate-300 rounded-2xl bg-white space-y-2">
                  <FileText size={40} className="mx-auto text-slate-900 mb-2" />
                  <p className="text-[14px] font-normal text-slate-900">No documents deposited</p>
                  <p className="text-[12px] text-slate-900 max-w-sm mx-auto">
                    Click "Add Document" above to upload credentials, identity cards, or letters for this employee.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAddingDocInModal(true)}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12px] font-semibold shadow-xs cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Upload Document</span>
                  </button>
                </div>
              )}
            </div>

            {/* MODAL FOOTER */}
            <div className="flex items-center justify-between px-6 py-3 bg-white border-t border-slate-200">
              <span className="text-[12px] text-slate-900 font-medium">
                Showing <strong className="font-semibold text-slate-900">{docsModalEmployee.documents?.length || 0}</strong> attached files
              </span>
              <button
                type="button"
                onClick={closeDocsModal}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[12px] font-semibold border border-slate-300 cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAILED DOCUMENT VIEWER POPUP MODAL */}
      {selectedDetailDoc && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in-fast">
          <div className="w-full max-w-4xl bg-white border border-slate-400 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] text-slate-950 overflow-hidden animate-scale-up">
            
            {/* DETAIL HEADER */}
            <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => { setSelectedDetailDoc(null); setSelectedDetailDocIndex(null); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-900 rounded-xl text-[12px] font-semibold border border-slate-300 transition-colors cursor-pointer shadow-xs"
                >
                  <ArrowLeft size={14} />
                  <span>Back to Grid</span>
                </button>
                <div>
                  <h3 className="text-[16px] font-semibold text-slate-950 leading-tight">
                    {selectedDetailDoc.name || selectedDetailDoc.label || 'Document Details'}
                  </h3>
                  <p className="text-[11px] font-normal text-slate-900">
                    {selectedDetailDoc.filename || selectedDetailDoc.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setSelectedDetailDoc(null); setSelectedDetailDocIndex(null); }}
                className="p-1.5 rounded-lg border border-slate-300 hover:bg-slate-200 text-slate-900 hover:text-black cursor-pointer transition-colors"
                title="Close detailed view"
              >
                <X size={18} />
              </button>
            </div>

            {/* DETAIL PREVIEW CONTAINER */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-100 flex flex-col items-center justify-center">
              {(() => {
                const docFile = selectedDetailDoc.file || selectedDetailDoc.file_data || '';
                const docFilename = selectedDetailDoc.filename || selectedDetailDoc.name || '';
                const isPdf = (docFile && docFile.startsWith('data:application/pdf')) || docFilename.toLowerCase().endsWith('.pdf');
                const isImg = (docFile && docFile.startsWith('data:image')) || docFilename.match(/\.(png|jpe?g|webp|gif)$/i);

                if (isPdf && docFile) {
                  return (
                    <div className="w-full h-[54vh] bg-white rounded-xl border border-slate-300 shadow-md overflow-hidden">
                      <iframe 
                        src={docFile} 
                        className="w-full h-full border-none" 
                        title={selectedDetailDoc.name || 'PDF Preview'} 
                      />
                    </div>
                  );
                }

                if (isImg && docFile) {
                  return (
                    <div className="w-full max-h-[54vh] flex items-center justify-center p-3 bg-white rounded-xl border border-slate-300 shadow-md overflow-auto">
                      <img 
                        src={docFile} 
                        alt={selectedDetailDoc.name || 'Document Preview'} 
                        className="max-h-[50vh] max-w-full object-contain rounded-lg"
                      />
                    </div>
                  );
                }

                return (
                  <div className="w-full max-w-md py-12 px-6 bg-white border border-slate-300 rounded-2xl shadow-sm text-center space-y-3">
                    <FileText size={52} className="mx-auto text-orange-500" />
                    <div>
                      <h4 className="text-[16px] font-semibold text-slate-900">{selectedDetailDoc.name || 'File Document'}</h4>
                      <p className="text-[12px] text-slate-900 mt-1">{selectedDetailDoc.filename || 'Direct preview is unavailable for this format.'}</p>
                    </div>
                    <p className="text-[11px] text-slate-900">
                      Use the download option below to inspect the file locally or open it in a new window.
                    </p>
                  </div>
                );
              })()}

              {/* METADATA INFO BAR */}
              <div className="w-full mt-4 bg-white border border-slate-300 rounded-xl p-3.5 shadow-xs grid grid-cols-2 md:grid-cols-4 gap-3 text-left">
                <div>
                  <span className="block text-[10px] font-semibold text-slate-900 uppercase">Document Name</span>
                  <span className="block text-[12px] font-semibold text-slate-900 truncate">{selectedDetailDoc.name || 'Document'}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-slate-900 uppercase">Original File</span>
                  <span className="block text-[12px] font-semibold text-slate-900 truncate">{selectedDetailDoc.filename || selectedDetailDoc.name}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-slate-900 uppercase">Format</span>
                  <span className="block text-[12px] font-semibold text-slate-900">
                    {selectedDetailDoc.file?.startsWith('data:application/pdf') ? 'PDF Document' : selectedDetailDoc.file?.startsWith('data:image') ? 'Image File' : 'Standard File'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-semibold text-slate-900 uppercase">Employee</span>
                  <span className="block text-[12px] font-semibold text-slate-900 truncate">{docsModalEmployee?.full_name || 'Staff'}</span>
                </div>
              </div>
            </div>

            {/* DETAIL ACTION BAR (Download, Update, Delete) */}
            <div className="flex items-center justify-between px-6 py-3.5 bg-white border-t border-slate-200">
              <div className="flex items-center gap-2">
                {selectedDetailDoc.file && (
                  <button
                    type="button"
                    onClick={() => downloadFile(selectedDetailDoc.file, selectedDetailDoc.filename || selectedDetailDoc.name)}
                    className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12px] font-semibold shadow-sm transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Download size={14} />
                    <span>Download File</span>
                  </button>
                )}
                {selectedDetailDoc.file && (
                  <button
                    type="button"
                    onClick={() => openBase64File(selectedDetailDoc.file, selectedDetailDoc.filename || selectedDetailDoc.name)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 rounded-xl text-[12px] font-semibold transition-all cursor-pointer shadow-xs"
                  >
                    <ExternalLink size={14} />
                    <span>Open in New Tab</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEditDoc(selectedDetailDocIndex)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-[12px] font-semibold transition-all cursor-pointer shadow-xs"
                >
                  <Edit size={14} />
                  <span>Update Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteDoc(selectedDetailDocIndex)}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-300 rounded-xl text-[12px] font-semibold transition-all cursor-pointer shadow-xs"
                >
                  <Trash2 size={14} />
                  <span>Delete Document</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UPDATE / EDIT DOCUMENT DIALOG */}
      {isEditingDoc && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in-fast">
          <div className="w-full max-w-md bg-white border border-slate-400 rounded-2xl shadow-2xl p-6 text-slate-950 animate-scale-up space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-[16px] font-semibold text-slate-900">Update Document</h3>
              <button 
                type="button"
                onClick={() => setIsEditingDoc(false)} 
                className="p-1 rounded text-slate-900 hover:text-black hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEditedDoc} className="space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Document Label / Name</label>
                <input
                  type="text"
                  required
                  value={docEditLabel}
                  onChange={(e) => setDocEditLabel(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-slate-950 text-[13px] font-medium focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Replace File (Optional)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    id="edit-doc-picker"
                    onChange={(e) => handleModalDocFileChange(e, true)}
                    className="hidden"
                  />
                  <label htmlFor="edit-doc-picker" className="bg-slate-100 border border-slate-300 hover:bg-slate-200 text-slate-900 px-3.5 py-1.5 rounded-xl cursor-pointer text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors shadow-xs">
                    <Upload size={14} />
                    <span>{docEditFilename ? 'Change Replacement' : 'Choose New File'}</span>
                  </label>
                  {docEditFilename && (
                    <span className="text-[11px] text-slate-900 font-semibold truncate max-w-[170px]" title={docEditFilename}>
                      {docEditFilename}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsEditingDoc(false)}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[12px] font-semibold border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12px] font-semibold shadow-sm cursor-pointer transition-all hover:scale-[1.02]"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* LEAVE REVIEW & REMARKS MODAL */}
      {reviewLeaveTarget && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in-fast">
          <div className="w-full max-w-lg bg-white border border-slate-400 rounded-2xl shadow-2xl p-6 text-slate-950 animate-scale-up space-y-5">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl ${
                  reviewLeaveTarget.status === 'approved' 
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                    : 'bg-red-100 text-red-800 border border-red-300'
                }`}>
                  {reviewLeaveTarget.status === 'approved' ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                </div>
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-950 tracking-tight">
                    {reviewLeaveTarget.status === 'approved' ? 'Approve Leave Application' : 'Reject Leave Application'}
                  </h3>
                  <p className="text-[12px] text-slate-700 font-normal">
                    Confirm your review decision and provide optional feedback or remarks
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => { setReviewLeaveTarget(null); setReviewRemarks(''); }} 
                className="p-1 rounded text-slate-700 hover:text-black hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Application Details Summary */}
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 space-y-2 text-[12.5px]">
              <div className="flex justify-between items-center">
                <span className="text-slate-600 font-medium">Employee:</span>
                <span className="text-slate-950 font-semibold">{reviewLeaveTarget.leave?.user?.full_name || 'Staff Member'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 font-medium">Leave Type & Duration:</span>
                <span className="text-slate-950 font-semibold">
                  <span className="uppercase text-[11px] px-2 py-0.5 bg-slate-200 rounded mr-1.5">{reviewLeaveTarget.leave?.leave_type?.replace('_', ' ')}</span>
                  {formatDateToDMY(reviewLeaveTarget.leave?.start_date)} to {formatDateToDMY(reviewLeaveTarget.leave?.end_date)} ({reviewLeaveTarget.leave?.days} day{reviewLeaveTarget.leave?.days > 1 ? 's' : ''})
                </span>
              </div>
              <div className="border-t border-slate-200 pt-2">
                <span className="text-slate-600 font-medium block mb-0.5">Application Reason:</span>
                <p className="text-slate-900 font-normal italic bg-white p-2 rounded border border-slate-200">
                  "{reviewLeaveTarget.leave?.reason || 'No reason provided'}"
                </p>
              </div>
            </div>

            {/* Remarks Input */}
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-slate-950 flex items-center justify-between">
                <span>Reviewer Remarks / Feedback (Optional)</span>
                <span className="text-[11px] font-normal text-slate-600">Visible to employee</span>
              </label>
              <textarea
                rows={3}
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder={
                  reviewLeaveTarget.status === 'approved'
                    ? "e.g., Approved. Please coordinate handover with team lead..."
                    : "e.g., Declined due to overlapping sprint deadlines / client presentation..."
                }
                className="w-full bg-white border border-slate-300 rounded-xl p-3 text-slate-950 text-[13px] font-medium placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => { setReviewLeaveTarget(null); setReviewRemarks(''); }}
                disabled={reviewSubmitting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[12.5px] font-semibold border border-slate-300 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmLeaveReview}
                disabled={reviewSubmitting}
                className={`px-5 py-2 text-white rounded-xl text-[12.5px] font-semibold shadow-md cursor-pointer transition-all flex items-center gap-1.5 ${
                  reviewLeaveTarget.status === 'approved'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-red-600 hover:bg-red-500'
                }`}
              >
                {reviewSubmitting ? (
                  <span>Processing...</span>
                ) : (
                  <>
                    {reviewLeaveTarget.status === 'approved' ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                    <span>Confirm {reviewLeaveTarget.status === 'approved' ? 'Approval' : 'Rejection'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
