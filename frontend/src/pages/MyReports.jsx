import React, { useState, useEffect, useCallback } from 'react';
import API_URL from '../config';
import { Search, FileSpreadsheet, X, Plus, ChevronDown } from '../components/Iconify';
import { exportToCSV } from '../utils/exportUtils';
import { useUI } from '../components/UIProvider';
import { getSocket } from '../socket';

const formatDateToDMY = (dateStr) => {
  if (!dateStr) return '--';
  const datePart = String(dateStr).split('T')[0];
  const parts = datePart.split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return datePart;
};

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

export default function MyReports({ user }) {
  const { showToast } = useUI();
  const [reports, setReports] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = 7;

  // Project Head Daily Work Log Modal state
  const isProjectHead = user?.role === 'project_head';
  const [projectsList, setProjectsList] = useState([]);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [logProjectId, setLogProjectId] = useState('general');
  const [logProjectSearch, setLogProjectSearch] = useState('');
  const [isProjDropdownOpen, setIsProjDropdownOpen] = useState(false);
  const [logDescription, setLogDescription] = useState('');
  const [submittingLog, setSubmittingLog] = useState(false);
  const todayIso = new Date().toISOString().split('T')[0];

  const userId = user?.id;

  const fetchData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const requests = [
        fetch(`${API_URL}/reports?submitted_by=${userId}`),
        fetch(`${API_URL}/attendance?user_id=${userId}`)
      ];
      if (isProjectHead) {
        requests.push(fetch(`${API_URL}/projects`));
      }
      const [repRes, attRes, projRes] = await Promise.all(requests);

      if (repRes.ok) {
        const repData = await repRes.json();
        const list = Array.isArray(repData) ? repData : [];
        // Ensure strictly scoped to current employee
        setReports(list.filter(r => String(r.submitted_by || r.user?.id || '') === String(userId)));
      }
      if (attRes.ok) {
        const attData = await attRes.json();
        const list = Array.isArray(attData) ? attData : [];
        setAttendanceRecords(list.filter(a => String(a.user_id || a.user?._id || a.user?.id || '') === String(userId)));
      }
      if (projRes && projRes.ok) {
        const projData = await projRes.json();
        setProjectsList(Array.isArray(projData) ? projData : []);
      }
    } catch (e) {
      console.error('Error loading my reports:', e);
      showToast('Error loading your reports', 'error');
    } finally {
      setLoading(false);
    }
  }, [userId, isProjectHead, showToast]);

  const handleLogWorkSubmit = async (e) => {
    e.preventDefault();
    if (!logDescription.trim()) return;
    setSubmittingLog(true);
    try {
      const isGeneral = logProjectId === 'general';
      const selectedProj = isGeneral ? null : projectsList.find(p => String(p.id) === String(logProjectId));
      const res = await fetch(`${API_URL}/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submitted_by: userId,
          task_id: null,
          project_id: isGeneral ? null : logProjectId,
          project_name: isGeneral ? 'General' : (selectedProj?.name || 'General'),
          content: logDescription.trim(),
          hours_spent: 0,
          progress: null,
          status: 'submitted'
        })
      });
      if (res.ok) {
        const saved = await res.json();
        const optimisticEntry = {
          ...saved,
          task: {
            title: null,
            id: null,
            project_id: isGeneral ? null : logProjectId,
            project: { name: isGeneral ? 'General' : (selectedProj?.name || 'General'), id: isGeneral ? null : logProjectId }
          },
          user
        };
        setReports(prev => [optimisticEntry, ...prev]);
        showToast('Daily work log saved successfully!', 'success');
        setIsLogModalOpen(false);
        setLogProjectId('general');
        setLogProjectSearch('');
        setIsProjDropdownOpen(false);
        setLogDescription('');
      } else {
        showToast('Failed to save daily work log.', 'error');
      }
    } catch (err) {
      console.error('Error saving work log:', err);
      showToast('Error saving daily work log.', 'error');
    } finally {
      setSubmittingLog(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const socket = getSocket();
    const handleDbChange = (event) => {
      if (['reports', 'attendance', 'tasks', 'projects'].includes(event?.collection)) {
        fetchData();
      }
    };
    socket.on('db_changed', handleDbChange);
    return () => {
      socket.off('db_changed', handleDbChange);
    };
  }, [fetchData]);

  // Build keys for reports that already exist
  const reportKeys = new Set(
    reports.map(rep => {
      const rDateStr = rep.created_at ? rep.created_at.split('T')[0] : '';
      return `${userId}__${rDateStr}`;
    })
  );

  // Merge attendance-only rows (days with attendance punched but no task report)
  const attendanceOnlyRows = attendanceRecords
    .filter(a => {
      const aDateStr = a.date ? (a.date.includes('T') ? a.date.split('T')[0] : a.date) : '';
      return aDateStr && !reportKeys.has(`${userId}__${aDateStr}`);
    })
    .map(a => {
      const aDateStr = a.date ? (a.date.includes('T') ? a.date.split('T')[0] : a.date) : '';
      return {
        id: `att-${a.id || a._id || aDateStr}`,
        isAttendanceOnly: true,
        created_at: aDateStr ? `${aDateStr}T00:00:00.000Z` : '',
        submitted_by: userId,
        hours_spent: a.hours_worked || a.total_hours || calcAttendanceHours(a),
        progress: null,
        content: '',
        task: null,
        user,
        _attendance: a
      };
    });

  const combinedReports = [...reports, ...attendanceOnlyRows].sort((a, b) => {
    const dA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const dB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return dB - dA;
  });

  const filteredReports = combinedReports.filter(rep => {
    const taskName = rep.task?.title?.toLowerCase() || '';
    const projName = rep.task?.project?.name?.toLowerCase() || '';
    const content = rep.content?.toLowerCase() || '';
    const s = searchTerm.toLowerCase();

    const matchesSearch = !s || taskName.includes(s) || projName.includes(s) || content.includes(s);
    if (!matchesSearch) return false;

    if (filterDate) {
      const repDate = rep.created_at ? rep.created_at.split('T')[0] : '';
      if (repDate !== filterDate) return false;
    }

    return true;
  });

  const totalPages = Math.ceil(filteredReports.length / perPage) || 1;
  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * perPage;
  const currentReports = filteredReports.slice(startIndex, startIndex + perPage);

  const handleExport = () => {
    const headers = [
      { label: 'S.No', key: 'sno' },
      { label: 'Date', key: 'date' },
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
        morning_io: `In: ${mIn} | Out: ${mOut}`,
        afternoon_io: `In: ${aIn} | Out: ${aOut}`,
        hours: `${calcAttendanceHours(att)} hrs`,
        project: r.isAttendanceOnly ? '-' : (r.task?.project?.name || 'General Project'),
        task: r.isAttendanceOnly ? '-' : (r.task?.title || 'Ad-hoc Assignment'),
        report: r.isAttendanceOnly ? '-' : (r.content || ''),
        progress: r.isAttendanceOnly ? '-' : `${r.progress || 0}%`
      };
    });
    exportToCSV({
      filename: 'my_daily_reports.xlsx',
      sheetName: 'My Reports',
      title: `${user?.full_name || 'Employee'} - Daily Work Reports`,
      headers,
      rows
    });
  };

  return (
    <div className="space-y-4 animate-fade-in-fast">
      {/* Toolbar */}
      <div className="bg-white border border-slate-300 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-[17px] font-semibold text-slate-950">My Daily Work Reports</h3>
            <p className="text-[12px] text-slate-900 font-normal">Your daily activity submissions, attendance timings, and hours worked</p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {isProjectHead && (
              <button
                type="button"
                onClick={() => setIsLogModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-[12px] font-semibold cursor-pointer shadow-xs active:scale-95 transition-all"
              >
                <Plus size={14} className="stroke-[2.5]" />
                <span>Log Daily Work</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 rounded-xl text-[12px] font-semibold cursor-pointer shadow-xs active:scale-95"
              title="Export My Reports to Excel"
            >
              <FileSpreadsheet size={13} className="text-emerald-600" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={fetchData}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-[12px] font-medium text-slate-950 hover:bg-slate-50 cursor-pointer shadow-xs"
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap pt-2 border-t border-slate-200">
          <div className="flex items-center bg-white border border-slate-400 rounded-xl px-3.5 py-2.5 shadow-2xs flex-1 min-w-[240px]">
            <Search size={18} className="text-slate-700 mr-2.5 shrink-0" />
            <input
              type="text"
              placeholder="Search by task, project, report..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="w-full bg-transparent text-[14px] text-slate-950 focus:outline-none placeholder:text-slate-500 font-medium border-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setCurrentPage(1); }}
                className="text-slate-500 hover:text-slate-950 p-0.5 rounded-full hover:bg-slate-200 transition-colors cursor-pointer shrink-0 ml-1.5"
              >
                <X size={16} className="stroke-[2.5]" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 bg-white border border-slate-400 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-slate-950 shadow-2xs">
            <span className="text-slate-700 font-medium">Date:</span>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => { setFilterDate(e.target.value); setCurrentPage(1); }}
              className="bg-transparent border-none text-[13.5px] font-semibold text-slate-950 focus:outline-none cursor-pointer"
            />
          </div>

          {(searchTerm || filterDate) && (
            <button
              type="button"
              onClick={() => { setSearchTerm(''); setFilterDate(''); setCurrentPage(1); }}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[13px] font-medium border border-slate-400 cursor-pointer transition-colors shadow-2xs"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {loading ? (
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
                        {startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-3 border border-slate-300 text-[13px] font-medium text-slate-950 whitespace-nowrap">
                        {formatDateToDMY(report.created_at)}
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
                    <td colSpan="8" className="border border-slate-300 p-8 text-center text-slate-900 italic text-[13px] font-medium">
                      No daily reports recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredReports.length > 0 && (
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200 text-[12.5px] text-slate-700">
              <span>
                Showing {startIndex + 1} to {Math.min(startIndex + perPage, filteredReports.length)} of {filteredReports.length} reports
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  className="px-3 py-1 bg-white border border-slate-300 rounded-lg font-medium disabled:opacity-50 cursor-pointer"
                >
                  Prev
                </button>
                <span className="font-semibold text-slate-900">Page {page} of {totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 bg-white border border-slate-300 rounded-lg font-medium disabled:opacity-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PROJECT HEAD DAILY WORK LOG MODAL */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white border border-slate-300 rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-[17px] font-bold text-slate-950">Log Daily Work</h3>
                <p className="text-[12px] text-slate-600">Record your work done for today</p>
              </div>
              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleLogWorkSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-slate-900 mb-1">Date</label>
                <input
                  type="text"
                  value={formatDateToDMY(todayIso)}
                  readOnly
                  disabled
                  className="w-full bg-slate-100 border border-slate-300 rounded-xl px-3.5 py-2 text-[13.5px] font-semibold text-slate-700 cursor-not-allowed"
                />
              </div>

              <div className="relative">
                <label className="block text-[12px] font-semibold text-slate-900 mb-1">Project / Category</label>
                <button
                  type="button"
                  onClick={() => setIsProjDropdownOpen(prev => !prev)}
                  className="w-full flex items-center justify-between bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-[13.5px] font-medium text-slate-950 focus:outline-none focus:border-orange-500 cursor-pointer"
                >
                  <span className="truncate">
                    {logProjectId === 'general'
                      ? 'General'
                      : (projectsList.find(p => String(p.id) === String(logProjectId))?.name || 'General')}
                  </span>
                  <ChevronDown size={16} className={`text-slate-500 ml-2 shrink-0 transition-transform ${isProjDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                {isProjDropdownOpen && (
                  <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-300 rounded-xl shadow-xl z-50 overflow-hidden">
                    <div className="p-2 border-b border-slate-200 bg-slate-50">
                      <div className="flex items-center bg-white border border-slate-300 focus-within:border-orange-500 rounded-lg px-2.5 py-1.5">
                        <Search size={14} className="text-slate-500 mr-2 shrink-0" />
                        <input
                          type="text"
                          autoFocus
                          value={logProjectSearch}
                          onChange={(e) => setLogProjectSearch(e.target.value)}
                          placeholder="Search project..."
                          className="w-full bg-transparent text-[13px] text-slate-950 focus:outline-none border-none"
                        />
                        {logProjectSearch && (
                          <button
                            type="button"
                            onClick={() => setLogProjectSearch('')}
                            className="text-slate-500 hover:text-slate-900 cursor-pointer ml-1"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto py-1">
                      <button
                        type="button"
                        onClick={() => {
                          setLogProjectId('general');
                          setIsProjDropdownOpen(false);
                          setLogProjectSearch('');
                        }}
                        className={`w-full text-left px-3.5 py-2 text-[13px] cursor-pointer hover:bg-orange-50 ${
                          logProjectId === 'general' ? 'bg-orange-50 text-orange-700 font-semibold' : 'text-slate-900'
                        }`}
                      >
                        General
                      </button>
                      {projectsList
                        .filter((proj) => (proj.name || '').toLowerCase().includes(logProjectSearch.toLowerCase()))
                        .map((proj) => (
                          <button
                            key={proj.id}
                            type="button"
                            onClick={() => {
                              setLogProjectId(proj.id);
                              setIsProjDropdownOpen(false);
                              setLogProjectSearch('');
                            }}
                            className={`w-full text-left px-3.5 py-2 text-[13px] cursor-pointer hover:bg-orange-50 ${
                              String(logProjectId) === String(proj.id) ? 'bg-orange-50 text-orange-700 font-semibold' : 'text-slate-900'
                            }`}
                          >
                            {proj.name}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-900 mb-1">Description (Work Done) *</label>
                <textarea
                  required
                  rows={4}
                  value={logDescription}
                  onChange={(e) => setLogDescription(e.target.value)}
                  placeholder="Describe the work completed today..."
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-[13.5px] text-slate-950 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-[13px] font-semibold border border-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingLog}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white rounded-xl text-[13px] font-semibold cursor-pointer shadow-xs"
                >
                  {submittingLog ? 'Saving...' : 'Save Work Log'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

