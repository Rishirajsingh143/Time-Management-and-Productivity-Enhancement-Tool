/**
 * Initial mock dataset for Cadence (seeded once when localStorage is empty).
 * Includes 12 users (1 admin), 160+ time entries across 30 days, 10 suggestions,
 * goals, admin productivity settings, 5 integrations, notifications, and 20 activity log items.
 */

import { toISODate } from '../core/utils.js';

function daysAgoISO(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toISODate(d);
}

function hoursAgoISO(n) {
  return new Date(Date.now() - n * 3600 * 1000).toISOString();
}

export function createSeedData() {
  const users = [
    {
      id: 'u-admin-1',
      name: 'Ananya Deshmukh',
      email: 'admin@cadence.app',
      password: 'Admin@123',
      role: 'ADMIN',
      status: 'Active',
      dailyTarget: 6,
      lastActive: hoursAgoISO(0.3),
      createdAt: daysAgoISO(60),
    },
    {
      id: 'u-1',
      name: 'Aarav Sharma',
      email: 'user@cadence.app',
      password: 'User@123',
      role: 'USER',
      status: 'Active',
      dailyTarget: 6,
      lastActive: hoursAgoISO(0.5),
      createdAt: daysAgoISO(45),
    },
    { id: 'u-2', name: 'Diya Kulkarni', email: 'diya.k@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 7, lastActive: hoursAgoISO(1.2), createdAt: daysAgoISO(40) },
    { id: 'u-3', name: 'Rohan Verma', email: 'rohan.v@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 6, lastActive: hoursAgoISO(2), createdAt: daysAgoISO(38) },
    { id: 'u-4', name: 'Ishita Nair', email: 'ishita.n@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 6, lastActive: hoursAgoISO(4), createdAt: daysAgoISO(35) },
    { id: 'u-5', name: 'Kabir Mehta', email: 'kabir.m@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 8, lastActive: hoursAgoISO(5), createdAt: daysAgoISO(33) },
    { id: 'u-6', name: 'Sneha Iyer', email: 'sneha.i@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 5, lastActive: hoursAgoISO(9), createdAt: daysAgoISO(30) },
    { id: 'u-7', name: 'Vikram Joshi', email: 'vikram.j@cadence.app', password: 'User@123', role: 'USER', status: 'Inactive', dailyTarget: 6, lastActive: hoursAgoISO(72), createdAt: daysAgoISO(29) },
    { id: 'u-8', name: 'Meera Chatterjee', email: 'meera.c@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 6, lastActive: hoursAgoISO(3), createdAt: daysAgoISO(25) },
    { id: 'u-9', name: 'Arjun Reddy', email: 'arjun.r@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 7, lastActive: hoursAgoISO(6), createdAt: daysAgoISO(22) },
    { id: 'u-10', name: 'Priya Malhotra', email: 'priya.m@cadence.app', password: 'User@123', role: 'USER', status: 'Active', dailyTarget: 6, lastActive: hoursAgoISO(11), createdAt: daysAgoISO(18) },
    { id: 'u-11', name: 'Siddharth Rao', email: 'siddharth.r@cadence.app', password: 'User@123', role: 'USER', status: 'Inactive', dailyTarget: 6, lastActive: hoursAgoISO(96), createdAt: daysAgoISO(15) },
  ];

  const taskTemplates = [
    { task: 'System Architecture Notes', category: 'Study', start: '08:30', end: '10:15' },
    { task: 'API Integration & Testing', category: 'Work', start: '10:30', end: '12:30' },
    { task: 'Afternoon Run & Mobility', category: 'Exercise', start: '13:15', end: '14:00' },
    { task: 'Algorithms Problem Set', category: 'Study', start: '14:30', end: '16:15' },
    { task: 'Client Sprint Review', category: 'Work', start: '16:30', end: '17:45' },
    { task: 'Reading & Journaling', category: 'Personal', start: '19:00', end: '19:45' },
    { task: 'Inbox Zero & Admin', category: 'Other', start: '20:00', end: '20:30' },
  ];

  const timeEntries = [];
  let entryId = 1;

  // Generate 75+ rich entries for primary demo user u-1 across 30 days
  for (let day = 0; day < 30; day += 1) {
    const date = daysAgoISO(day);
    const countForDay = day === 0 ? 3 : (day % 4 === 0 ? 2 : 3);
    for (let j = 0; j < countForDay; j += 1) {
      const tpl = taskTemplates[(day + j * 2) % taskTemplates.length];
      const [sh, sm] = tpl.start.split(':').map(Number);
      const [eh, em] = tpl.end.split(':').map(Number);
      const durationMinutes = (eh * 60 + em) - (sh * 60 + sm);
      timeEntries.push({
        id: `te-${entryId++}`,
        userId: 'u-1',
        task: tpl.task,
        category: tpl.category,
        date,
        startTime: tpl.start,
        endTime: tpl.end,
        durationMinutes,
        notes: day === 0 ? 'Deep focus block' : '',
        createdAt: `${date}T${tpl.end}:00`,
      });
    }
  }

  // Generate 90+ entries across the other 10 regular users so admin views & leaderboards are rich
  const otherUserIds = users.filter((u) => u.role === 'USER' && u.id !== 'u-1').map((u) => u.id);
  otherUserIds.forEach((uid, uIdx) => {
    for (let k = 0; k < 9; k += 1) {
      const day = (k * 3 + uIdx) % 28;
      const date = daysAgoISO(day);
      const tpl = taskTemplates[(uIdx + k) % taskTemplates.length];
      const [sh, sm] = tpl.start.split(':').map(Number);
      const [eh, em] = tpl.end.split(':').map(Number);
      const durationMinutes = (eh * 60 + em) - (sh * 60 + sm);
      timeEntries.push({
        id: `te-${entryId++}`,
        userId: uid,
        task: tpl.task,
        category: tpl.category,
        date,
        startTime: tpl.start,
        endTime: tpl.end,
        durationMinutes,
        notes: '',
        createdAt: `${date}T${tpl.end}:00`,
      });
    }
  });

  const suggestions = [
    { id: 'sug-1', userId: 'u-1', title: 'Protect 9:00 AM–12:00 PM for deep Study/Work', reason: 'Based on last 7 days: 68% of high-output sessions happened before noon', priority: 'High', status: 'Pending' },
    { id: 'sug-2', userId: 'u-1', title: 'Schedule a 10m break after 90m focus blocks', reason: 'Detected 4 sessions exceeding your 90m break interval', priority: 'Medium', status: 'In progress' },
    { id: 'sug-3', userId: 'u-1', title: 'Batch Other/Admin tasks into a single 30m slot', reason: 'Context switching reduced your afternoon score by 9%', priority: 'Medium', status: 'Followed' },
    { id: 'sug-4', userId: 'u-1', title: 'Add 30m Exercise on Tuesdays and Thursdays', reason: 'Days with Exercise logged show +14% higher evening focus', priority: 'Low', status: 'Pending' },
    { id: 'sug-5', userId: 'u-1', title: 'Wrap up work before 8:30 PM to protect sleep', reason: 'Late sessions logged on 3 days this month', priority: 'High', status: 'Pending' },
    { id: 'sug-6', userId: 'u-1', title: 'Use Pomodoro 25/5 for Algorithms Problem Set', reason: 'Helps maintain momentum on multi-hour Study blocks', priority: 'Medium', status: 'Followed' },
    { id: 'sug-7', userId: 'u-1', title: 'Set a weekly target of 12h for Study', reason: 'You averaged 10.4h/week over the past 30 days', priority: 'Low', status: 'Pending' },
    { id: 'sug-8', userId: 'u-1', title: 'Review weekly Timesheet every Friday at 5 PM', reason: 'Keeps categorization accuracy above 95%', priority: 'Low', status: 'Dismissed' },
    { id: 'sug-9', userId: 'u-1', title: 'Silence Slack notifications during morning sprints', reason: 'Reduces unplanned interruptions by ~25m/day', priority: 'High', status: 'In progress' },
    { id: 'sug-10', userId: 'u-1', title: 'Start your day with your hardest 45m task', reason: 'Morning completion rate is 2.1x higher than evening', priority: 'Medium', status: 'Followed' },
  ];

  const goals = [
    { id: 'g-1', userId: 'u-1', title: 'Deep Study Hours', category: 'Study', period: 'Weekly', targetHours: 14 },
    { id: 'g-2', userId: 'u-1', title: 'Focused Work Output', category: 'Work', period: 'Weekly', targetHours: 18 },
    { id: 'g-3', userId: 'u-1', title: 'Daily Movement', category: 'Exercise', period: 'Daily', targetHours: 1 },
  ];

  const settings = {
    dailyTargetHours: 6,
    weeklyTargetHours: 36,
    overtimeLimitHours: 9,
    minBreakIntervalMinutes: 90,
    idleTimeoutMinutes: 15,
    productiveCategories: ['Study', 'Work', 'Exercise'],
    unproductiveCategories: ['Personal', 'Other'],
    scoreWeights: { hours: 60, category: 40 },
  };

  const integrations = [
    { id: 'int-gcal', name: 'Google Calendar', description: 'Two-way sync for scheduled focus blocks and meetings.', connected: true, lastSynced: hoursAgoISO(0.4) },
    { id: 'int-trello', name: 'Trello', description: 'Import board cards directly into your quick-start task picker.', connected: true, lastSynced: hoursAgoISO(2.1) },
    { id: 'int-slack', name: 'Slack', description: 'Automatically set status to Focusing when your timer runs.', connected: false, lastSynced: null },
    { id: 'int-jira', name: 'Jira', description: 'Push logged Work hours to sprint issue worklogs.', connected: false, lastSynced: null },
    { id: 'int-github', name: 'GitHub', description: 'Link commits and PR reviews to time entries automatically.', connected: true, lastSynced: hoursAgoISO(1.0) },
  ];

  const notifications = [
    { id: 'n-1', userId: 'u-1', title: '6-day focus streak!', body: 'You hit your daily goal 6 days in a row.', read: false, createdAt: hoursAgoISO(1) },
    { id: 'n-2', userId: 'u-1', title: 'New productivity insight', body: 'Your best focus window this week is 9 AM – 12 PM.', read: false, createdAt: hoursAgoISO(5) },
    { id: 'n-3', userId: 'u-1', title: 'Weekly report ready', body: 'Review your category breakdown in Insights.', read: true, createdAt: hoursAgoISO(24) },
    { id: 'n-4', userId: 'u-admin-1', title: 'System health nominal', body: 'All 3 active integrations synced cleanly.', read: false, createdAt: hoursAgoISO(2) },
  ];

  const activityLog = Array.from({ length: 20 }, (_, i) => {
    const actions = [
      { action: 'SETTINGS_UPDATE', target: 'Productivity Score weights (60/40)', actor: 'Ananya Deshmukh' },
      { action: 'USER_UPDATED', target: 'Kabir Mehta daily target -> 8h', actor: 'Ananya Deshmukh' },
      { action: 'INTEGRATION_SYNC', target: 'Google Calendar synced', actor: 'System' },
      { action: 'USER_CREATED', target: 'Siddharth Rao invited to workspace', actor: 'Ananya Deshmukh' },
      { action: 'REPORT_EXPORT', target: 'Monthly organization CSV exported', actor: 'Ananya Deshmukh' },
    ];
    const pick = actions[i % actions.length];
    return {
      id: `log-${i + 1}`,
      actor: pick.actor,
      action: pick.action,
      target: pick.target,
      timestamp: hoursAgoISO(i * 3 + 0.5),
    };
  });

  return {
    users,
    timeEntries,
    suggestions,
    goals,
    settings,
    integrations,
    notifications,
    activityLog,
  };
}
