import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { 
  Clock, 
  Plus, 
  Calendar, 
  FileText, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Users, 
  Filter, 
  X,
  Send,
  Building,
  User,
  ShieldCheck,
  ChevronRight
} from '../components/Iconify';
import API_URL from '../config';
import { useUI } from '../components/UIProvider';

export default function LeavesPermissions({ user }) {
  const { showToast } = useUI();
  const [activeTab, setActiveTab] = useState('my_requests'); // 'my_requests' or 'team_requests' (for head/admin)
  const [myPage, setMyPage] = useState(1);
  const [teamPage, setTeamPage] = useState(1);
  const ITEMS_PER_PAGE = 5;
  const [myLeaves, setMyLeaves] = useState([]);
  const [teamLeaves, setTeamLeaves] = useState([]);
  const [loading, setLoading] = useState(true);

  // Apply modal states
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [requestType, setRequestType] = useState('casual');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [days, setDays] = useState(1);

  // Auto-calculate leave days from startDate to endDate, excluding Sundays
  useEffect(() => {
    if (!startDate || !endDate) return;
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const [ey, em, ed] = endDate.split('-').map(Number);
    if (!sy || !sm || !sd || !ey || !em || !ed) return;
    const start = new Date(sy, sm - 1, sd);
    const end = new Date(ey, em - 1, ed);
    if (end < start) {
      setDays(0);
      return;
    }
    let count = 0;
    const cursor = new Date(start);
    while (cursor <= end) {
      if (cursor.getDay() !== 0) count += 1; // Exclude Sunday (0)
      cursor.setDate(cursor.getDate() + 1);
    }
    setDays(requestType === 'half_day' && count === 1 ? 0.5 : count);
  }, [startDate, endDate, requestType]);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Status Filter for history
  const [statusFilter, setStatusFilter] = useState('all');

  // Review modal state for team leaves (Admin / Authorized Reviewer)
  const [reviewTarget, setReviewTarget] = useState(null); // { leave, status: 'approved' | 'rejected' }
  const [reviewRemarks, setReviewRemarks] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const isProjectHead = user?.role === 'project_head';
  const isAdmin = user?.role === 'admin';

  // Format date helper: YYYY-MM-DD -> DD-MM-YYYY
  const formatDateToDMY = (dateStr) => {
    if (!dateStr) return '--';
    try {
      const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
      const parts = cleanDate.split('-');
      if (parts.length === 3 && parts[0].length === 4) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
      return cleanDate;
    } catch {
      return dateStr;
    }
  };

  const handleReviewTeamLeave = async () => {
    if (!reviewTarget) return;
    const { leave, status } = reviewTarget;
    setReviewSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/leaves/${leave.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          reviewed_by: user?.id,
          remarks: reviewRemarks.trim() || null
        })
      });
      if (res.ok) {
        showToast(`Leave application marked as ${status}`, 'success');
        setReviewTarget(null);
        setReviewRemarks('');
        loadData();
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

  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Fetch own requests
      const myRes = await fetch(`${API_URL}/leaves?user_id=${user?.id}`);
      const myData = await myRes.json();
      setMyLeaves(Array.isArray(myData) ? myData : []);

      // 2. If Project Head or Admin, fetch team leaves
      if (isProjectHead || isAdmin) {
        if (isProjectHead) {
          // Find team members assigned under this Project Head's projects
          const [projRes, taskRes, allLeavesRes] = await Promise.all([
            fetch(`${API_URL}/projects`),
            fetch(`${API_URL}/tasks`),
            fetch(`${API_URL}/leaves`)
          ]);
          const projects = await projRes.json();
          const allTasks = await taskRes.json();
          const allLeaves = await allLeavesRes.json();

          // Projects owned by this head
          const headProjectIds = (projects || [])
            .filter(p => String(p.project_head_id) === String(user?.id))
            .map(p => String(p.id));

          // Task assignees under this head's projects
          const subordinateUserIds = new Set();
          (allTasks || []).forEach(t => {
            if (headProjectIds.includes(String(t.project_id)) && t.assigned_to) {
              subordinateUserIds.add(String(t.assigned_to));
            }
          });

          // Filter leaves of subordinates
          const subordinatesLeaves = (allLeaves || []).filter(l => 
            subordinateUserIds.has(String(l.user_id))
          );
          setTeamLeaves(subordinatesLeaves);
        } else if (isAdmin) {
          // Admin can see all leaves
          const allLeavesRes = await fetch(`${API_URL}/leaves`);
          const allLeaves = await allLeavesRes.json();
          setTeamLeaves(Array.isArray(allLeaves) ? allLeaves : []);
        }
      }
    } catch (e) {
      console.error('Error loading leaves:', e);
      showToast('Could not load leave records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.id) {
      loadData();
    }
  }, [user]);

  const handleApply = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      showToast('Please provide a reason for the request', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/leaves`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.id,
          leave_type: requestType,
          start_date: startDate,
          end_date: endDate,
          days: Number(days || 1),
          reason: reason.trim()
        })
      });

      if (res.ok) {
        showToast('Request submitted successfully for review', 'success');
        setIsApplyModalOpen(false);
        setReason('');
        setDays(1);
        setRequestType('casual');
        loadData();
      } else {
        showToast('Failed to submit request', 'error');
      }
    } catch (e) {
      console.error(e);
      showToast('Error sending application', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Filter list by status
  const filterList = (list) => {
    if (statusFilter === 'all') return list;
    return list.filter(l => l.status === statusFilter);
  };

  const displayedMyLeaves = [...filterList(myLeaves)].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  const displayedTeamLeaves = [...filterList(teamLeaves)].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

  // Leave counts summary
  const myPendingCount = myLeaves.filter(l => l.status === 'pending').length;
  const myApprovedCount = myLeaves.filter(l => l.status === 'approved').length;
  const myRejectedCount = myLeaves.filter(l => l.status === 'rejected').length;

  return (
    <div className="space-y-6 animate-fade-in text-slate-900 font-medium">
      {/* METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-300 rounded-xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11.5px] font-medium text-slate-900 uppercase tracking-wider block">Total Applied</span>
            <span className="text-[22px] font-semibold text-slate-950">{myLeaves.length}</span>
          </div>
          <div className="p-2.5 bg-slate-100 rounded-lg text-slate-900 border border-slate-300">
            <Calendar size={19} />
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded-xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11.5px] font-medium text-amber-900 uppercase tracking-wider block">Pending Approval</span>
            <span className="text-[22px] font-semibold text-amber-950">{myPendingCount}</span>
          </div>
          <div className="p-2.5 bg-amber-50 rounded-lg text-amber-900 border border-amber-300">
            <Clock size={19} />
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded-xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11.5px] font-medium text-emerald-900 uppercase tracking-wider block">Approved</span>
            <span className="text-[22px] font-semibold text-emerald-950">{myApprovedCount}</span>
          </div>
          <div className="p-2.5 bg-emerald-50 rounded-lg text-emerald-900 border border-emerald-300">
            <CheckCircle2 size={19} />
          </div>
        </div>

        <div className="bg-white border border-slate-300 rounded-xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11.5px] font-medium text-red-900 uppercase tracking-wider block">Rejected</span>
            <span className="text-[22px] font-semibold text-red-950">{myRejectedCount}</span>
          </div>
          <div className="p-2.5 bg-red-50 rounded-lg text-red-900 border border-red-300">
            <XCircle size={19} />
          </div>
        </div>
      </div>

      {/* TABS & FILTER BAR WITH APPLY ACTION INLINE */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-300 pb-3">
        <div className="flex items-center gap-2 overflow-x-auto min-w-0 flex-1">
          <div
            onClick={() => setActiveTab('my_requests')}
            className="flex items-center gap-3 text-[13.5px] font-medium text-slate-700 cursor-pointer whitespace-nowrap px-1 py-1.5"
          >
            <span>Total: <strong className="text-slate-950">{myLeaves.length}</strong></span>
            <span className="text-slate-400">&bull;</span>
            <span>Pending: <strong className="text-amber-700">{myLeaves.filter(l => l.status === 'pending').length}</strong></span>
            <span className="text-slate-400">&bull;</span>
            <span>Approved: <strong className="text-emerald-700">{myLeaves.filter(l => l.status === 'approved').length}</strong></span>
          </div>

          {(isProjectHead || isAdmin) && (
            <button
              onClick={() => setActiveTab('team_requests')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'team_requests'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white text-slate-900 hover:bg-slate-100 border border-slate-300'
              }`}
            >
              <Users size={15} />
              <span>{isProjectHead ? 'Subordinates / Team Requests' : 'All Organization Applications'}</span>
              <span className={`text-[11px] px-1.5 py-0.2 rounded-full ${activeTab === 'team_requests' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-900'}`}>
                {teamLeaves.length}
              </span>
            </button>
          )}
        </div>

        {/* STATUS FILTER & APPLY BUTTON ROW */}
        <div className="flex items-center gap-3 shrink-0 self-start lg:self-auto flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-medium text-slate-900 whitespace-nowrap">Filter Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-[12.5px] font-medium text-slate-950 focus:outline-none shadow-xs"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <button
            onClick={() => setIsApplyModalOpen(true)}
            className="flex items-center justify-center gap-1.5 bg-orange-600 hover:bg-orange-500 text-white px-3.5 py-1.5 rounded-xl text-[13px] font-semibold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-md cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} className="stroke-[2.5]" />
            <span>Apply Leave</span>
          </button>
        </div>
      </div>

      {/* CONTENT TABLES */}
      {loading ? (
        <div className="flex items-center justify-center h-48 bg-white rounded-xl border border-slate-400 shadow-md">
          <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-orange-500"></div>
        </div>
      ) : activeTab === 'my_requests' ? (
        /* MY REQUESTS & AUDIT HISTORY TABLE */
        <div className="bg-white rounded-xl border border-slate-400 overflow-hidden shadow-md">
          <div className="p-4 border-b border-slate-300 bg-slate-50 flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-semibold text-slate-950">My Request History</h3>
              <p className="text-[12px] text-slate-900 font-normal">Real-time status of your leave applications</p>
            </div>
            <span className="text-[12px] font-medium text-slate-900">
              Showing {displayedMyLeaves.length} application(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left border-collapse">
              <thead>
                <tr className="bg-[#3715ca] text-white">
                  <th className="px-4 py-3 text-[13.5px] font-semibold text-center border border-slate-300 w-16">S.No.</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 w-36">Category</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[120px] whitespace-nowrap">From Date</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[120px] whitespace-nowrap">To Date</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold text-center border border-slate-300 w-24 whitespace-nowrap">Days</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[200px]">Reason & Purpose</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold text-center border border-slate-300 w-28">Status</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[170px]">Reviewed By</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[190px]">Review Remarks</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[130px] whitespace-nowrap">Applied Date</th>
                </tr>
              </thead>
              <tbody>
                {displayedMyLeaves
                  .slice((myPage - 1) * ITEMS_PER_PAGE, myPage * ITEMS_PER_PAGE)
                  .map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-sm font-normal text-slate-900 border border-slate-300 text-center">
                      {(myPage - 1) * ITEMS_PER_PAGE + idx + 1}
                    </td>
                    <td className="px-4 py-3 border border-slate-300">
                      <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 text-slate-950 rounded-md text-xs font-medium uppercase block w-fit">
                        {item.leave_type?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal whitespace-nowrap">
                      {formatDateToDMY(item.start_date)}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal whitespace-nowrap">
                      {formatDateToDMY(item.end_date)}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-medium text-center whitespace-nowrap">
                      {item.days} day{item.days > 1 ? 's' : ''}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[13px] font-normal text-slate-950">
                      {item.reason}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-medium uppercase ${
                        item.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                          : item.status === 'rejected'
                          ? 'bg-red-100 text-red-950 border border-red-300'
                          : 'bg-amber-100 text-amber-950 border border-amber-300'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal">
                      {item.reviewer?.full_name ? (
                        <div>
                          <span className="font-semibold text-slate-950 block">{item.reviewer.full_name}</span>
                          <span className="text-[10.5px] text-slate-700 capitalize">({item.reviewer.role?.replace('_', ' ') || 'Admin'})</span>
                        </div>
                      ) : item.status !== 'pending' ? (
                        <span className="text-slate-700 italic text-[11.5px]">Executive Admin</span>
                      ) : (
                        <span className="text-amber-800 text-[11px] font-semibold italic">Pending review</span>
                      )}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12.5px] font-normal text-slate-950 max-w-[220px]">
                      {item.remarks ? (
                        <div className="relative group">
                          <div
                            className={`p-2 rounded-lg border text-[12px] leading-tight cursor-default ${
                              item.status === 'approved'
                                ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                                : item.status === 'rejected'
                                ? 'bg-red-50/70 border-red-300 text-red-950'
                                : 'bg-slate-50 border-slate-300 text-slate-950'
                            }`}
                          >
                            <span className="font-semibold text-[10.5px] block uppercase tracking-wider mb-0.5 opacity-90">
                              {item.status === 'approved' ? 'Approval Note:' : item.status === 'rejected' ? 'Rejection Reason:' : 'Remark:'}
                            </span>
                            <span className="block truncate">{item.remarks}</span>
                          </div>
                          <div className="pointer-events-none opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-64 p-3 rounded-xl bg-slate-900 text-white text-[12px] leading-relaxed shadow-xl">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-300 mb-1">
                              {item.status === 'approved' ? 'Approval Note' : item.status === 'rejected' ? 'Rejection Reason' : 'Remark'}
                            </span>
                            <p className="whitespace-normal break-words">{item.remarks}</p>
                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-700 italic text-[11.5px]">No remarks provided</span>
                      )}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-900 font-normal whitespace-nowrap">
                      {formatDateToDMY(item.created_at)}
                    </td>
                  </tr>
                ))}
                {displayedMyLeaves.length === 0 && (
                  <tr>
                    <td colSpan="10" className="border border-slate-300 p-8 text-center text-slate-900 italic text-[13px] font-medium">
                      No applications recorded under current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {Math.ceil(displayedMyLeaves.length / ITEMS_PER_PAGE) > 1 && (
            <div className="px-4 py-3 border-t border-slate-300 bg-slate-50 flex items-center justify-between text-xs">
              <span className="text-slate-700 font-medium">
                Page {myPage} of {Math.ceil(displayedMyLeaves.length / ITEMS_PER_PAGE)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={myPage === 1}
                  onClick={() => setMyPage(p => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={myPage >= Math.ceil(displayedMyLeaves.length / ITEMS_PER_PAGE)}
                  onClick={() => setMyPage(p => Math.min(Math.ceil(displayedMyLeaves.length / ITEMS_PER_PAGE), p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* SUBORDINATES / TEAM LEAVES VIEW (FOR PROJECT HEADS & ADMINS) */
        <div className="bg-white rounded-xl border border-slate-400 overflow-hidden shadow-md">
          <div className="p-4 border-b border-slate-300 bg-slate-50 flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-semibold text-slate-950">
                {isProjectHead ? 'Subordinates & Project Team Members History' : 'All Organization Employee Applications'}
              </h3>
              <p className="text-[12px] text-slate-900 font-normal">
                {isProjectHead 
                  ? 'Audit records of team members allocated to your workspaces. Approvals are managed by the Executive Admin.'
                  : 'Complete log of employee leave requests across all departments.'}
              </p>
            </div>
            <span className="text-[12px] font-medium text-slate-900">
              Showing {displayedTeamLeaves.length} record(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left border-collapse">
              <thead>
                <tr className="bg-[#3715ca] text-white">
                  <th className="px-4 py-3 text-[13.5px] font-semibold text-center border border-slate-300 w-16">S.No.</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[180px]">Team Member</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 w-32">Type</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[120px] whitespace-nowrap">From Date</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[120px] whitespace-nowrap">To Date</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold text-center border border-slate-300 w-24 whitespace-nowrap">Days</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[200px]">Reason</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold text-center border border-slate-300 w-28">Status</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[170px]">Reviewed By</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[190px]">Review Remarks</th>
                  <th className="px-4 py-3 text-[13.5px] font-semibold border border-slate-300 min-w-[130px] whitespace-nowrap">Applied Date</th>
                  {(isAdmin || isProjectHead) && (
                    <th className="px-4 py-3 text-[13.5px] font-semibold text-center border border-slate-300 w-32">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {displayedTeamLeaves
                  .slice((teamPage - 1) * ITEMS_PER_PAGE, teamPage * ITEMS_PER_PAGE)
                  .map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-sm font-normal text-slate-900 border border-slate-300 text-center">
                      {(teamPage - 1) * ITEMS_PER_PAGE + idx + 1}
                    </td>
                    <td className="px-4 py-3 border border-slate-300">
                      <span className="block text-[14px] font-medium text-slate-950">{item.user?.full_name || 'Employee'}</span>
                      <span className="block text-[11px] font-normal text-slate-900">{item.user?.department || 'Staff'} &bull; <span className="capitalize">{item.user?.role?.replace('_', ' ') || 'Member'}</span></span>
                    </td>
                    <td className="px-4 py-3 border border-slate-300">
                      <span className="px-2.5 py-1 bg-slate-100 border border-slate-300 text-slate-950 rounded-md text-xs font-medium uppercase block w-fit">
                        {item.leave_type?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal whitespace-nowrap">
                      {formatDateToDMY(item.start_date)}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal whitespace-nowrap">
                      {formatDateToDMY(item.end_date)}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-medium text-center whitespace-nowrap">
                      {item.days} day{item.days > 1 ? 's' : ''}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[13px] font-normal text-slate-950">
                      {item.reason}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-medium uppercase ${
                        item.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                          : item.status === 'rejected'
                          ? 'bg-red-100 text-red-950 border border-red-300'
                          : 'bg-amber-100 text-amber-950 border border-amber-300'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-950 font-normal">
                      {item.reviewer?.full_name ? (
                        <div>
                          <span className="font-semibold text-slate-950 block">{item.reviewer.full_name}</span>
                          <span className="text-[10.5px] text-slate-700 capitalize">({item.reviewer.role?.replace('_', ' ') || 'Admin'})</span>
                        </div>
                      ) : item.status !== 'pending' ? (
                        <span className="text-slate-700 italic text-[11.5px]">Admin Action</span>
                      ) : (
                        <span className="text-amber-800 text-[11px] font-semibold italic">Pending review</span>
                      )}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12.5px] font-normal text-slate-950">
                      {item.remarks ? (
                        <div className={`p-2 rounded-lg border text-[12px] leading-tight ${
                          item.status === 'approved'
                            ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                            : item.status === 'rejected'
                            ? 'bg-red-50/70 border-red-300 text-red-950'
                            : 'bg-slate-50 border-slate-300 text-slate-950'
                        }`}>
                          <span className="font-semibold text-[10.5px] block uppercase tracking-wider mb-0.5 opacity-90">
                            {item.status === 'approved' ? 'Approval Note:' : item.status === 'rejected' ? 'Rejection Reason:' : 'Remark:'}
                          </span>
                          "{item.remarks}"
                        </div>
                      ) : (
                        <span className="text-slate-700 italic text-[11.5px]">No remarks added</span>
                      )}
                    </td>
                    <td className="px-4 py-3 border border-slate-300 text-[12px] text-slate-900 font-normal whitespace-nowrap">
                      {formatDateToDMY(item.created_at)}
                    </td>
                    {(isAdmin || isProjectHead) && (
                      <td className="px-4 py-3 border border-slate-300 text-center">
                        {item.status === 'pending' ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => { setReviewTarget({ leave: item, status: 'approved' }); setReviewRemarks(item.remarks || ''); }}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg cursor-pointer flex items-center gap-1 text-[11.5px] font-medium transition-colors"
                              title="Approve Leave"
                            >
                              <CheckCircle2 size={14} />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => { setReviewTarget({ leave: item, status: 'rejected' }); setReviewRemarks(item.remarks || ''); }}
                              className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-800 border border-red-300 rounded-lg cursor-pointer flex items-center gap-1 text-[11.5px] font-medium transition-colors"
                              title="Reject Leave"
                            >
                              <XCircle size={14} />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-900 font-medium">Completed</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {displayedTeamLeaves.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin || isProjectHead ? "10" : "9"} className="border border-slate-300 p-8 text-center text-slate-900 italic text-[13px] font-medium">
                      {isProjectHead 
                        ? 'No subordinate leave applications found.'
                        : 'No employee leave records found.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {Math.ceil(displayedTeamLeaves.length / ITEMS_PER_PAGE) > 1 && (
            <div className="px-4 py-3 border-t border-slate-300 bg-slate-50 flex items-center justify-between text-xs">
              <span className="text-slate-700 font-medium">
                Page {teamPage} of {Math.ceil(displayedTeamLeaves.length / ITEMS_PER_PAGE)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={teamPage === 1}
                  onClick={() => setTeamPage(p => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={teamPage >= Math.ceil(displayedTeamLeaves.length / ITEMS_PER_PAGE)}
                  onClick={() => setTeamPage(p => Math.min(Math.ceil(displayedTeamLeaves.length / ITEMS_PER_PAGE), p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL FOR APPLYING LEAVE OR PERMISSION */}
      {isApplyModalOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-slate-950/70 backdrop-blur-sm animate-fade-in font-sans">
          <div className="w-full max-w-md bg-white border border-slate-300 rounded-3xl shadow-2xl overflow-hidden text-slate-950 flex flex-col max-h-[90vh] animate-scale-up">
            
            {/* MODAL BANNER / HEADER (PINNED TOP) */}
            <div className="bg-gradient-to-r from-orange-100/90 via-white to-amber-100/80 border-b border-orange-200 px-5 sm:px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-600/30">
                  <Calendar size={20} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-950 leading-tight">Apply Leave</h3>
                  <p className="text-[12px] text-slate-700 font-normal mt-0.5">
                    Submits request directly to administration
                  </p>
                </div>
              </div>

              {/* CLOSE BUTTON */}
              <button
                type="button"
                onClick={() => setIsApplyModalOpen(false)}
                className="text-slate-900 hover:text-black bg-white hover:bg-orange-100 p-2 rounded-xl border border-slate-300 hover:border-orange-400 transition-all cursor-pointer shadow-2xs"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 flex-1 min-h-0 overflow-y-auto">
            <form onSubmit={handleApply} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Applicant</label>
                <div className="bg-slate-100 border border-slate-300 rounded-xl px-3.5 py-2 text-[13px] text-slate-950 font-medium">
                  {user?.full_name} <span className="text-[11px] text-slate-800">({user?.role?.replace('_', ' ')})</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Request Category</label>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value)}
                  className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                >
                  <option value="half_day">Half Day Leave</option>
                  <option value="casual">Casual Leave</option>
                  <option value="sick">Sick Leave</option>
                  <option value="earned">Earned Leave</option>
                  <option value="emergency">Emergency Leave</option>
                  <option value="unpaid">Unpaid Leave</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-900 mb-1">From Date</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[12.5px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-900 mb-1">To Date</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[12.5px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Duration / Total Days</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  required
                  value={days}
                  onChange={(e) => setDays(e.target.value)}
                  className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-900 mb-1">Reason / Note for Absence</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Specify brief justification or timing details..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-white border border-slate-300 hover:border-slate-400 rounded-xl px-3.5 py-2 text-[13px] font-normal text-slate-950 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsApplyModalOpen(false)}
                  className="px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-900 rounded-xl text-[13.5px] font-semibold border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[13.5px] font-semibold shadow-md shadow-orange-600/20 cursor-pointer flex items-center gap-1.5"
                >
                  {submitting && <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-white"></div>}
                  <span>Submit Request</span>
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* TEAM LEAVE REVIEW WITH REMARKS MODAL */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in-fast">
          <div className="w-full max-w-lg bg-white border border-slate-400 rounded-2xl shadow-2xl p-6 text-slate-950 animate-scale-up space-y-5">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl ${
                  reviewTarget.status === 'approved' 
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                    : 'bg-red-100 text-red-800 border border-red-300'
                }`}>
                  {reviewTarget.status === 'approved' ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
                </div>
                <div>
                  <h3 className="text-[17px] font-semibold text-slate-950 tracking-tight">
                    {reviewTarget.status === 'approved' ? 'Approve Leave Application' : 'Reject Leave Application'}
                  </h3>
                  <p className="text-[12px] text-slate-700 font-normal">
                    Confirm review decision and provide optional remarks for the employee
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => { setReviewTarget(null); setReviewRemarks(''); }} 
                className="p-1 rounded text-slate-700 hover:text-black hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Application Details Summary */}
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3.5 space-y-2 text-[12.5px]">
              <div className="flex justify-between items-center">
                <span className="text-slate-600 font-medium">Applicant:</span>
                <span className="text-slate-950 font-semibold">{reviewTarget.leave?.user?.full_name || 'Employee'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600 font-medium">Leave Type & Duration:</span>
                <span className="text-slate-950 font-semibold">
                  <span className="uppercase text-[11px] px-2 py-0.5 bg-slate-200 rounded mr-1.5">{reviewTarget.leave?.leave_type?.replace('_', ' ')}</span>
                  {formatDateToDMY(reviewTarget.leave?.start_date)} to {formatDateToDMY(reviewTarget.leave?.end_date)} ({reviewTarget.leave?.days} day{reviewTarget.leave?.days > 1 ? 's' : ''})
                </span>
              </div>
              <div className="border-t border-slate-200 pt-2">
                <span className="text-slate-600 font-medium block mb-0.5">Application Reason:</span>
                <p className="text-slate-900 font-normal italic bg-white p-2 rounded border border-slate-200">
                  "{reviewTarget.leave?.reason || 'No reason provided'}"
                </p>
              </div>
            </div>

            {/* Remarks Input */}
            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-slate-950 flex items-center justify-between">
                <span>Review Remarks / Notes (Optional)</span>
                <span className="text-[11px] font-normal text-slate-600">Visible to applicant</span>
              </label>
              <textarea
                rows={3}
                value={reviewRemarks}
                onChange={(e) => setReviewRemarks(e.target.value)}
                placeholder={
                  reviewTarget.status === 'approved'
                    ? "e.g., Approved. Ensure all pending deliverables are handed over."
                    : "e.g., Declined due to critical client deadline this week."
                }
                className="w-full bg-white border border-slate-300 rounded-xl p-3 text-slate-950 text-[13px] font-medium placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => { setReviewTarget(null); setReviewRemarks(''); }}
                disabled={reviewSubmitting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[13.5px] font-semibold border border-slate-300 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReviewTeamLeave}
                disabled={reviewSubmitting}
                className={`px-5 py-2 text-white rounded-xl text-[13.5px] font-semibold shadow-md cursor-pointer transition-all flex items-center gap-1.5 ${
                  reviewTarget.status === 'approved'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-red-600 hover:bg-red-500'
                }`}
              >
                {reviewSubmitting ? (
                  <span>Processing...</span>
                ) : (
                  <>
                    {reviewTarget.status === 'approved' ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                    <span>Confirm {reviewTarget.status === 'approved' ? 'Approval' : 'Rejection'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
