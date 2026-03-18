/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldCheck, 
  Bell, 
  Moon, 
  Sun, 
  MapPin, 
  Droplets, 
  Wind, 
  Eye, 
  CloudRain,
  TreeDeciduous,
  Cpu,
  AlertTriangle,
  House,
  BarChart3,
  Settings,
  User,
  ChevronRight,
  Activity,
  Plane,
  Navigation,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Battery,
  Signal,
  Wifi,
  Video,
  Mic,
  Zap,
  Network,
  MessageSquare,
  Smartphone,
  Volume2,
  VolumeX,
  Layers,
  Info,
  CheckCircle2,
  XCircle,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, Polyline } from 'react-leaflet';
import L from 'leaflet';
import mockData from './data/mockSensors.json';

// Fix Leaflet default icon issue
import 'leaflet/dist/leaflet.css';

enum UserRole {
  ADMIN = 'Administrator',
  MONITOR = 'Monitor'
}

type ThreatLevel = 'aman' | 'verify' | 'bahaya';

interface SensorData {
  timestamp: string;
  sensor_id: string;
  sensor_type: 'camera' | 'audio' | 'thermal' | 'motion' | 'vibration';
  value: string;
  location: [number, number];
  prediction: string;
  confidence?: number;
}

interface Message {
  id: string;
  text: string;
  sender: 'system' | 'user';
  timestamp: string;
}

const CHART_DATA = [
  { name: 'Mon', detection: 40, alerts: 24 },
  { name: 'Tue', detection: 30, alerts: 13 },
  { name: 'Wed', detection: 20, alerts: 98 },
  { name: 'Thu', detection: 27, alerts: 39 },
  { name: 'Fri', detection: 18, alerts: 48 },
  { name: 'Sat', detection: 23, alerts: 38 },
  { name: 'Sun', detection: 34, alerts: 43 },
];

const SENSOR_ICONS_MAP = {
  camera: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
  audio: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
  thermal: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 1 1 4 0Z"/></svg>',
  motion: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 22s0-4 7-4 13 4 13 4"/><circle cx="12" cy="6" r="3"/><path d="M12 9v11"/></svg>',
  vibration: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 10 3 3 3-3 3 3 3-3 3 3 3-3"/><path d="m2 14 3 3 3-3 3 3 3-3 3 3 3-3"/></svg>',
};

function createCustomIcon(type: string, prediction: string) {
  const color = prediction === 'aman' ? '#3b82f6' : '#ef4444';
  const html = `
    <div class="relative flex items-center justify-center">
      <div class="absolute w-8 h-8 rounded-full bg-white shadow-lg border-2" style="border-color: ${color}"></div>
      <div class="relative z-10" style="color: ${color}">
        ${(SENSOR_ICONS_MAP as any)[type] || ''}
      </div>
      ${prediction !== 'aman' ? `<div class="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-pulse"></div>` : ''}
    </div>
  `;
  return L.divIcon({
    html,
    className: 'custom-div-icon',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

function MapEvents({ onMapClick, enabled }: { onMapClick: (latlng: L.LatLng) => void; enabled: boolean }) {
  useMapEvents({
    click(e) {
      if (enabled) {
        onMapClick(e.latlng);
      }
    },
  });
  return null;
}

export default function App() {
  const [logs, setLogs] = useState<SensorData[]>(mockData as SensorData[]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('Overview');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isSimulating, setIsSimulating] = useState(true);
  const [userRole, setUserRole] = useState<UserRole>(UserRole.ADMIN);
  const [showRoleSelector, setShowRoleSelector] = useState(false);

  // FarmGuard Specific State
  const [threatLevel, setThreatLevel] = useState<ThreatLevel>('aman');
  const [verifyTimer, setVerifyTimer] = useState<number | null>(null);
  const [aiScores, setAiScores] = useState({ cv: 0, ar: 0, tm: 0 });
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', text: 'Selamat datang di FarmGuard Assist. Sistem pemantauan ancaman aktif 24/7.', sender: 'system', timestamp: new Date().toISOString() }
  ]);
  const [sirenOn, setSirenOn] = useState(false);
  const [lampMode, setLampMode] = useState<'danger' | 'warn' | 'safe'>('safe');

  // Drone State
  const [dronePos, setDronePos] = useState<[number, number]>([3.139, 101.6869]);
  const [droneAlt, setDroneAlt] = useState(0);
  const [droneBattery, setDroneBattery] = useState(98);
  const [isDroneFlying, setIsDroneFlying] = useState(false);
  const [droneHeading, setDroneHeading] = useState(0);

  // Autonomous State
  const [isAutonomous, setIsAutonomous] = useState(false);
  const [waypoints, setWaypoints] = useState<[number, number][]>([]);
  const [currentWaypointIndex, setCurrentWaypointIndex] = useState(0);
  const [savedPaths, setSavedPaths] = useState<{ name: string; points: [number, number][] }[]>([]);
  const [isPlacingWaypoints, setIsPlacingWaypoints] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Simulation logic
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      const types: SensorData['sensor_type'][] = ['camera', 'audio', 'thermal', 'motion', 'vibration'];
      const predictions = ['harimau', 'gajah', 'buaya', 'ular', 'aman'];
      const type = types[Math.floor(Math.random() * types.length)];
      const prediction = predictions[Math.floor(Math.random() * predictions.length)];
      
      const newEntry: SensorData = {
        timestamp: new Date().toISOString(),
        sensor_id: `${type.toUpperCase().slice(0, 3)}-${Math.floor(Math.random() * 999).toString().padStart(3, '0')}`,
        sensor_type: type,
        value: `raw_data_${Math.random().toString(36).substring(7)}`,
        location: [3.139 + (Math.random() - 0.5) * 0.05, 101.6869 + (Math.random() - 0.5) * 0.05],
        prediction: prediction,
        confidence: prediction === 'aman' ? 0 : Math.floor(Math.random() * 30) + 70,
      };

      setLogs(prev => [newEntry, ...prev].slice(0, 20));

      // Update AI Scores if threat detected
      if (prediction !== 'aman') {
        setAiScores({
          cv: Math.floor(Math.random() * 30) + 70,
          ar: Math.floor(Math.random() * 30) + 70,
          tm: Math.floor(Math.random() * 30) + 70,
        });
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [isSimulating]);

  // Threat Level Logic
  useEffect(() => {
    const activeThreats = logs.filter(l => l.prediction !== 'aman' && (new Date().getTime() - new Date(l.timestamp).getTime()) < 30000);
    const count = activeThreats.length;

    if (count >= 2) {
      setThreatLevel('bahaya');
      setLampMode('danger');
      setVerifyTimer(null);
    } else if (count === 1) {
      setThreatLevel('verify');
      setLampMode('warn');
      if (verifyTimer === null) setVerifyTimer(30);
    } else {
      setThreatLevel('aman');
      setLampMode('safe');
      setVerifyTimer(null);
    }
  }, [logs]);

  // Verify Timer Logic
  useEffect(() => {
    if (verifyTimer === null || verifyTimer <= 0) return;
    const timer = setInterval(() => {
      setVerifyTimer(prev => (prev !== null && prev > 0) ? prev - 1 : null);
    }, 1000);
    return () => clearInterval(timer);
  }, [verifyTimer]);

  // Auto-clear verify state
  useEffect(() => {
    if (verifyTimer === 0 && threatLevel === 'verify') {
      // If no new threat confirmed, reset to aman
      setThreatLevel('aman');
      setLampMode('safe');
      setVerifyTimer(null);
    }
  }, [verifyTimer, threatLevel]);

  // Autonomous Patrol Logic
  useEffect(() => {
    if (!isDroneFlying || !isAutonomous || waypoints.length === 0) return;

    const patrolInterval = setInterval(() => {
      const target = waypoints[currentWaypointIndex];
      const [currLat, currLng] = dronePos;
      const [targetLat, targetLng] = target;

      const dLat = targetLat - currLat;
      const dLng = targetLng - currLng;
      const distance = Math.sqrt(dLat * dLat + dLng * dLng);

      if (distance < 0.0005) {
        // Reached waypoint
        setCurrentWaypointIndex((prev) => (prev + 1) % waypoints.length);
      } else {
        // Move towards target
        const step = 0.0002;
        const ratio = step / distance;
        setDronePos([currLat + dLat * ratio, currLng + dLng * ratio]);
        
        // Update heading
        const angle = Math.atan2(dLng, dLat) * (180 / Math.PI);
        setDroneHeading(angle);
      }
      
      // Drain battery slightly faster in flight
      setDroneBattery(prev => Math.max(0, prev - 0.01));
    }, 1000);

    return () => clearInterval(patrolInterval);
  }, [isDroneFlying, isAutonomous, waypoints, currentWaypointIndex, dronePos]);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
    document.documentElement.classList.toggle('dark');
  };

  const stats = useMemo(() => {
    const warningCount = logs.filter(l => l.prediction !== 'aman').length;
    const onlineDevices = 4; // Mocked
    return { warningCount, onlineDevices };
  }, [logs]);

  const mapCenter = useMemo(() => {
    if (activeTab === 'Drone' || (activeTab === 'Monitoring' && isDroneFlying)) return dronePos;
    if (logs.length === 0) return [3.139, 101.6869] as [number, number];
    return logs[0].location;
  }, [logs, activeTab, dronePos, isDroneFlying]);

  const moveDrone = (latOffset: number, lngOffset: number) => {
    if (!isDroneFlying || isAutonomous) return;
    setDronePos(prev => [prev[0] + latOffset, prev[1] + lngOffset]);
  };

  const addWaypoint = () => {
    setWaypoints(prev => [...prev, [dronePos[0] + (Math.random() - 0.5) * 0.01, dronePos[1] + (Math.random() - 0.5) * 0.01]]);
  };

  const handleMapClick = (latlng: L.LatLng) => {
    setWaypoints(prev => [...prev, [latlng.lat, latlng.lng]]);
  };

  const saveCurrentPath = () => {
    if (waypoints.length === 0) return;
    const name = prompt('Enter path name:', `Path ${savedPaths.length + 1}`);
    if (name) {
      setSavedPaths(prev => [...prev, { name, points: [...waypoints] }]);
    }
  };

  const loadPath = (path: { name: string; points: [number, number][] }) => {
    setWaypoints([...path.points]);
    setCurrentWaypointIndex(0);
    setIsAutonomous(false);
  };

  const generateReport = () => {
    const reportHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>WildGuard AI - Sensor Report</title>
        <style>
          body { font-family: sans-serif; padding: 40px; color: #1e293b; background: #f8fafc; }
          h1 { color: #10b981; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
          .meta { color: #64748b; font-size: 12px; margin-bottom: 30px; }
          table { width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
          th, td { padding: 12px 15px; text-align: left; border-bottom: 1px solid #e2e8f0; }
          th { background: #f1f5f9; font-size: 11px; text-transform: uppercase; color: #64748b; }
          tr:last-child td { border-bottom: none; }
          .badge { padding: 4px 8px; rounded: 4px; font-size: 10px; font-weight: bold; text-transform: uppercase; border-radius: 4px; }
          .badge-red { background: #fee2e2; color: #ef4444; }
          .badge-blue { background: #dbeafe; color: #3b82f6; }
        </style>
      </head>
      <body>
        <h1>WildGuard AI: Monitoring Report</h1>
        <div class="meta">Generated on: ${new Date().toLocaleString()} | Total Entries: ${logs.length}</div>
        
        <h3>Live Sensor Logs</h3>
        <table>
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Sensor ID</th>
              <th>Type</th>
              <th>Prediction</th>
              <th>Location</th>
            </tr>
          </thead>
          <tbody>
            ${logs.map(log => `
              <tr>
                <td>${new Date(log.timestamp).toLocaleString()}</td>
                <td>${log.sensor_id}</td>
                <td>${log.sensor_type}</td>
                <td><span class="badge ${log.prediction === 'aman' ? 'badge-blue' : 'badge-red'}">${log.prediction}</span></td>
                <td>${log.location[0].toFixed(4)}, ${log.location[1].toFixed(4)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <h3>Drone Telemetry</h3>
        <p>Current Position: ${dronePos[0].toFixed(6)}, ${dronePos[1].toFixed(6)}</p>
        <p>Current Altitude: ${droneAlt}m</p>
        <p>Battery Level: ${Math.floor(droneBattery)}%</p>
        
        <footer style="margin-top: 50px; font-size: 10px; color: #94a3b8; text-align: center;">
          &copy; 2026 WildGuard AI Systems - Confidential
        </footer>
      </body>
      </html>
    `;
    const blob = new Blob([reportHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wildguard-report-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const deletePath = (index: number) => {
    setSavedPaths(prev => prev.filter((_, i) => i !== index));
  };

  const clearWaypoints = () => {
    setWaypoints([]);
    setIsAutonomous(false);
    setCurrentWaypointIndex(0);
  };

  const droneIcon = L.divIcon({
    html: `
      <div class="relative flex items-center justify-center transition-transform duration-300" style="transform: rotate(${droneHeading}deg)">
        <div class="absolute w-10 h-10 bg-emerald-500/20 rounded-full animate-ping"></div>
        <div class="relative z-10 text-emerald-500 bg-white p-1 rounded-full shadow-lg border-2 border-emerald-500">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>
        </div>
      </div>
    `,
    className: 'drone-div-icon',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });

  return (
    <div className={`min-h-screen ${isDarkMode ? 'dark' : ''}`}>
      <div className="app-container shadow-2xl">
        {/* Header */}
        <header className="px-6 py-4 flex items-center justify-between bg-panel border-b border-border sticky top-0 z-50">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="font-bold text-xl tracking-tight">
              Wild<span className="text-emerald-500">Guard</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-[10px] font-bold transition-all ${
              threatLevel === 'bahaya' ? 'bg-red-500/10 border-red-500/30 text-red-500 animate-pulse' :
              threatLevel === 'verify' ? 'bg-amber-500/10 border-amber-500/30 text-amber-500' :
              'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
            }`}>
              <div className={`w-1.5 h-1.5 rounded-full ${
                threatLevel === 'bahaya' ? 'bg-red-500' :
                threatLevel === 'verify' ? 'bg-amber-500' :
                'bg-emerald-500'
              }`} />
              {threatLevel.toUpperCase()}
            </div>
            <button 
              onClick={() => setIsSimulating(!isSimulating)}
              className={`p-2 rounded-full transition-colors ${isSimulating ? 'text-emerald-500 bg-emerald-500/10' : 'text-text-muted hover:bg-zinc-100 dark:hover:bg-zinc-800'}`}
              title={isSimulating ? "Simulation Running" : "Simulation Paused"}
            >
              <Activity className={`w-5 h-5 ${isSimulating ? 'animate-pulse' : ''}`} />
            </button>
            <button className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors relative">
              <Bell className="w-5 h-5 text-text-muted" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-panel" />
            </button>
            <button 
              onClick={toggleDarkMode}
              className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              {isDarkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5 text-text-muted" />}
            </button>
            <div className="relative">
              <button 
                onClick={() => setShowRoleSelector(!showRoleSelector)}
                className="flex items-center gap-2 p-1 pr-3 rounded-full bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all"
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white ${userRole === UserRole.ADMIN ? 'bg-purple-500' : 'bg-blue-500'}`}>
                  <User className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <p className="text-[8px] font-bold text-text-muted uppercase leading-none">Role</p>
                  <p className="text-[10px] font-bold text-text-main leading-tight">{userRole}</p>
                </div>
              </button>
              
              <AnimatePresence>
                {showRoleSelector && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-2 w-40 bg-panel border border-border rounded-2xl shadow-xl z-[60] overflow-hidden"
                  >
                    <div className="p-2 space-y-1">
                      {Object.values(UserRole).map(role => (
                        <button
                          key={role}
                          onClick={() => {
                            setUserRole(role);
                            setShowRoleSelector(false);
                            if (role === UserRole.MONITOR && activeTab === 'Drone') {
                              setActiveTab('Overview');
                            }
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                            userRole === role 
                              ? 'bg-emerald-500 text-white' 
                              : 'text-text-muted hover:bg-zinc-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4" />
                          {role}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Tabs */}
        <div className="flex px-6 py-4 gap-6 bg-panel border-b border-border overflow-x-auto custom-scrollbar">
          {['Overview', 'Monitoring', 'AI Engine', 'Alerts', 'Architecture', 'Reports'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`text-[11px] font-bold pb-1 transition-all relative whitespace-nowrap ${
                activeTab === tab ? 'text-text-main' : 'text-text-muted'
              }`}
            >
              {tab.toUpperCase()}
              {activeTab === tab && (
                <motion.div 
                  layoutId="activeTab"
                  className="absolute -bottom-1 left-0 right-0 h-0.5 bg-emerald-500"
                />
              )}
            </button>
          ))}
        </div>

        <div className="p-6 space-y-6">
          {activeTab === 'Overview' && (
            <>
              {/* Weather Hero */}
              <div className="weather-gradient rounded-3xl p-6 text-white card-shadow relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-20">
                  <Sun className="w-32 h-32" />
                </div>
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <div className="flex items-center gap-1 text-sm font-medium opacity-90">
                        <MapPin className="w-3 h-3" /> Gua Musang, Kelantan
                      </div>
                      <div className="text-xs opacity-70 mt-1">
                        {currentTime.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long' })}
                      </div>
                    </div>
                    <div className="text-4xl">⛅</div>
                  </div>
                  
                  <div className="flex items-baseline gap-1 mb-6">
                    <span className="text-6xl font-bold">32</span>
                    <span className="text-2xl font-medium opacity-80">°C</span>
                    <span className="text-lg ml-4 opacity-90">Partly Cloudy</span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-4 border-t border-white/20">
                    <div className="flex flex-col items-center gap-1">
                      <Droplets className="w-4 h-4 opacity-70" />
                      <span className="text-[10px] font-medium">78%</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <Wind className="w-4 h-4 opacity-70" />
                      <span className="text-[10px] font-medium">12 km/h</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <Eye className="w-4 h-4 opacity-70" />
                      <span className="text-[10px] font-medium">8 km</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <CloudRain className="w-4 h-4 opacity-70" />
                      <span className="text-[10px] font-medium">40%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Square Grid */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow flex flex-col items-center text-center relative group cursor-pointer">
                  <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl flex items-center justify-center mb-2">
                    <TreeDeciduous className="w-6 h-6" />
                  </div>
                  <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Sectors</div>
                  <div className="text-xl font-bold text-emerald-600">12</div>
                  <div className="text-[9px] text-text-muted mt-1">Ladang Aktif</div>
                </div>
                
                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow flex flex-col items-center text-center relative group cursor-pointer">
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-panel" />
                  <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl flex items-center justify-center mb-2">
                    <Cpu className="w-6 h-6" />
                  </div>
                  <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Devices</div>
                  <div className="text-xl font-bold text-blue-600">5</div>
                  <div className="text-[9px] text-text-muted mt-1">{stats.onlineDevices} Online</div>
                </div>

                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow flex flex-col items-center text-center relative group cursor-pointer">
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-panel" />
                  <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-xl flex items-center justify-center mb-2">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider">Warnings</div>
                  <div className="text-xl font-bold text-red-600">{stats.warningCount}</div>
                  <div className="text-[9px] text-text-muted mt-1">Hari Ini</div>
                </div>

                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow flex flex-col items-center text-center relative group cursor-pointer">
                  <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/30 text-purple-600 rounded-xl flex items-center justify-center mb-2">
                    <Zap className="w-6 h-6" />
                  </div>
                  <div className="text-[10px] font-bold text-text-muted uppercase tracking-wider">AI Accuracy</div>
                  <div className="text-xl font-bold text-purple-600">98.3%</div>
                  <div className="text-[9px] text-text-muted mt-1">Model Confidence</div>
                </div>
              </div>

              {/* Activity Chart */}
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-1 h-6 bg-purple-500 rounded-full" />
                  <h2 className="font-bold text-lg">Activity Overview</h2>
                  <div className="flex-1 h-px bg-border" />
                </div>
                
                <div className="bg-panel p-4 rounded-3xl border border-border card-shadow">
                  <div className="flex items-center justify-between mb-6">
                    <div className="text-sm font-bold">Detection & Alerts</div>
                    <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">
                      {['Daily', 'Weekly', 'Monthly'].map(f => (
                        <button key={f} className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${f === 'Daily' ? 'bg-panel shadow-sm text-text-main' : 'text-text-muted'}`}>
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={CHART_DATA}>
                        <defs>
                          <linearGradient id="colorDetection" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorAlerts" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDarkMode ? '#334155' : '#e2e8f0'} />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8'}} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: isDarkMode ? '#1e293b' : '#ffffff', borderColor: '#e2e8f0', borderRadius: '12px', fontSize: '10px' }}
                        />
                        <Area type="monotone" dataKey="detection" stroke="#3b82f6" fillOpacity={1} fill="url(#colorDetection)" strokeWidth={2} />
                        <Area type="monotone" dataKey="alerts" stroke="#ef4444" fillOpacity={1} fill="url(#colorAlerts)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'Monitoring' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-1 h-6 bg-emerald-500 rounded-full" />
                <h2 className="font-bold text-lg">Geospatial Monitoring</h2>
                <div className="flex-1 h-px bg-border" />
              </div>

              <div className="bg-panel rounded-3xl border border-border card-shadow overflow-hidden h-[400px] relative z-0">
                <MapContainer center={mapCenter} zoom={13} style={{ height: '100%', width: '100%' }}>
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapUpdater center={mapCenter} />
                  <MapEvents onMapClick={handleMapClick} enabled={isPlacingWaypoints} />
                  {waypoints.length > 1 && (
                    <Polyline 
                      positions={waypoints} 
                      pathOptions={{ color: '#10b981', weight: 3, dashArray: '5, 10', opacity: 0.6 }} 
                    />
                  )}
                  {isDroneFlying && (
                    <>
                      <Marker position={dronePos} icon={droneIcon}>
                        <Popup>
                          <div className="text-xs font-bold">UAV-01 ({isAutonomous ? 'Auto' : 'Manual'})</div>
                          <div className="text-[10px]">Alt: {droneAlt}m | Bat: {Math.floor(droneBattery)}%</div>
                        </Popup>
                      </Marker>
                      {waypoints.map((wp, idx) => (
                        <Marker 
                          key={`wp-${idx}`} 
                          position={wp} 
                          icon={L.divIcon({ 
                            html: `<div class="w-4 h-4 bg-emerald-500/50 border-2 border-emerald-500 rounded-full flex items-center justify-center text-[8px] text-white font-bold">${idx + 1}</div>`,
                            className: 'wp-icon',
                            iconSize: [16, 16]
                          })} 
                        />
                      ))}
                    </>
                  )}
                  {logs.map((log, i) => (
                    <Marker 
                      key={log.timestamp + log.sensor_id} 
                      position={log.location}
                      icon={createCustomIcon(log.sensor_type, log.prediction)}
                    >
                      <Popup>
                        <div className="p-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase text-emerald-600">{log.sensor_id}</span>
                            <span className="text-[10px] text-zinc-400">{new Date(log.timestamp).toLocaleTimeString()}</span>
                          </div>
                          <div className="text-xs font-bold uppercase mb-1">{log.prediction} Detected</div>
                          <div className="text-[10px] text-zinc-500 font-mono">{log.value}</div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>

              {/* Decision Engine Status */}
              <div className={`p-6 rounded-3xl border transition-all ${
                threatLevel === 'bahaya' ? 'bg-red-500/10 border-red-500/30' :
                threatLevel === 'verify' ? 'bg-amber-500/10 border-amber-500/30' :
                'bg-emerald-500/10 border-emerald-500/30'
              }`}>
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                    threatLevel === 'bahaya' ? 'bg-red-500 text-white' :
                    threatLevel === 'verify' ? 'bg-amber-500 text-white' :
                    'bg-emerald-500 text-white'
                  }`}>
                    {threatLevel === 'bahaya' ? <AlertTriangle className="w-6 h-6" /> :
                     threatLevel === 'verify' ? <Eye className="w-6 h-6" /> :
                     <CheckCircle2 className="w-6 h-6" />}
                  </div>
                  <div>
                    <div className="text-sm font-bold uppercase tracking-tight">Decision Engine: {threatLevel.toUpperCase()}</div>
                    <div className="text-[10px] text-text-muted font-bold">
                      {threatLevel === 'bahaya' ? '🚨 ANCAMAN TINGGI - Semua peringatan aktif' :
                       threatLevel === 'verify' ? `🔍 VERIFIKASI: ${verifyTimer}s - Menunggu konfirmasi` :
                       '✅ Sistem berjalan normal'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-panel p-4 rounded-2xl border border-border card-shadow">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-4">Live Sensor Readings</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                  {logs.map((log, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-border">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${log.prediction === 'aman' ? 'bg-blue-500' : 'bg-red-500 animate-pulse'}`} />
                        <div>
                          <p className="text-[10px] font-bold uppercase">{log.sensor_id}</p>
                          <p className="text-[9px] text-text-muted">{log.prediction.toUpperCase()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-mono">{log.location[0].toFixed(4)}, {log.location[1].toFixed(4)}</p>
                        <p className="text-[9px] text-text-muted">{new Date(log.timestamp).toLocaleTimeString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'AI Engine' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-1 h-6 bg-purple-500 rounded-full" />
                <h2 className="font-bold text-lg">AI Processing Engine</h2>
                <div className="flex-1 h-px bg-border" />
              </div>

              <div className="grid grid-cols-1 gap-4">
                {/* CV Module */}
                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-xs">
                      <Eye className="w-4 h-4 text-purple-500" /> Computer Vision (YOLO v8)
                    </div>
                    <div className="text-[10px] font-bold text-emerald-500">● AKTIF</div>
                  </div>
                  <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${aiScores.cv}%` }}
                      className="h-full bg-gradient-to-r from-purple-500 to-blue-500"
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-text-muted font-bold">
                    <span>Confidence</span>
                    <span>{aiScores.cv}%</span>
                  </div>
                </div>

                {/* Audio Module */}
                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-xs">
                      <Mic className="w-4 h-4 text-orange-500" /> Audio Recognition
                    </div>
                    <div className="text-[10px] font-bold text-emerald-500">● AKTIF</div>
                  </div>
                  <div className="flex items-center gap-1 h-8">
                    {[...Array(20)].map((_, i) => (
                      <motion.div 
                        key={i}
                        animate={{ height: [4, Math.random() * 24 + 4, 4] }}
                        transition={{ repeat: Infinity, duration: 0.5, delay: i * 0.05 }}
                        className="w-1 bg-orange-500 rounded-full"
                      />
                    ))}
                  </div>
                  <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${aiScores.ar}%` }}
                      className="h-full bg-gradient-to-r from-orange-500 to-red-500"
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-text-muted font-bold">
                    <span>Audio Match</span>
                    <span>{aiScores.ar}%</span>
                  </div>
                </div>

                {/* Thermal Module */}
                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-xs">
                      <Zap className="w-4 h-4 text-cyan-500" /> Thermal Analysis
                    </div>
                    <div className="text-[10px] font-bold text-emerald-500">● AKTIF</div>
                  </div>
                  <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${aiScores.tm}%` }}
                      className="h-full bg-gradient-to-r from-cyan-500 to-blue-500"
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-text-muted font-bold">
                    <span>Thermal Match</span>
                    <span>{aiScores.tm}%</span>
                  </div>
                </div>

                {/* Sensor Fusion */}
                <div className="bg-panel p-6 rounded-3xl border border-border card-shadow text-center space-y-4">
                  <div className="text-[10px] font-bold text-purple-500 uppercase tracking-widest">Sensor Fusion Engine</div>
                  <div className="text-5xl font-bold font-mono text-emerald-500">
                    {Math.round((aiScores.cv + aiScores.ar + aiScores.tm) / 3)}%
                  </div>
                  <div className="text-[10px] text-text-muted font-bold">
                    Status: {threatLevel === 'bahaya' ? '🚨 ANCAMAN TINGGI' : threatLevel === 'verify' ? '⚠️ PERLU VERIFIKASI' : '✅ AMAN'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Alerts' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-1 h-6 bg-orange-500 rounded-full" />
                <h2 className="font-bold text-lg">Alert & Notifikasi</h2>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* WhatsApp Widget */}
              <div className="bg-[#111b21] rounded-3xl overflow-hidden border border-border card-shadow">
                <div className="bg-[#202c33] p-4 flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-white text-xl">🌿</div>
                  <div>
                    <div className="text-sm font-bold text-[#e9edef]">FarmGuard Assist</div>
                    <div className="text-[10px] text-[#8696a0]">🔒 End-to-end encrypted</div>
                  </div>
                </div>
                <div className="p-4 h-64 overflow-y-auto custom-scrollbar space-y-3 bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-repeat">
                  {messages.map(msg => (
                    <div key={msg.id} className={`max-w-[85%] p-3 text-xs leading-relaxed ${
                      msg.sender === 'system' ? 'wa-bubble-in text-[#e9edef] mr-auto' : 'wa-bubble-out text-[#e9edef] ml-auto'
                    }`}>
                      {msg.text}
                      <div className="text-[9px] text-[#8696a0] text-right mt-1">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ✓✓
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bg-[#202c33] p-3 flex items-center gap-3">
                  <div className="flex-1 bg-[#2a3942] rounded-lg px-4 py-2 text-sm text-[#8696a0]">Mesej...</div>
                  <MessageSquare className="w-5 h-5 text-[#8696a0]" />
                </div>
              </div>

              {/* Siren & Lamp Controls */}
              <div className="bg-panel p-6 rounded-3xl border border-border card-shadow space-y-6">
                <div className="text-xs font-bold uppercase tracking-widest text-text-muted">Hardware Controls</div>
                
                <div className="flex justify-center gap-8">
                  <div className="text-center space-y-2">
                    <div className={`w-12 h-12 rounded-full border-2 transition-all ${lampMode === 'danger' ? 'bg-red-500 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.8)]' : 'bg-red-500/10 border-red-500/20'}`} />
                    <div className="text-[9px] font-bold text-text-muted">MERAH</div>
                  </div>
                  <div className="text-center space-y-2">
                    <div className={`w-12 h-12 rounded-full border-2 transition-all ${lampMode === 'warn' ? 'bg-amber-500 border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.8)]' : 'bg-amber-500/10 border-amber-500/20'}`} />
                    <div className="text-[9px] font-bold text-text-muted">KUNING</div>
                  </div>
                  <div className="text-center space-y-2">
                    <div className={`w-12 h-12 rounded-full border-2 transition-all ${lampMode === 'safe' ? 'bg-emerald-500 border-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.8)]' : 'bg-emerald-500/10 border-emerald-500/20'}`} />
                    <div className="text-[9px] font-bold text-text-muted">HIJAU</div>
                  </div>
                </div>

                <button 
                  onClick={() => setSirenOn(!sirenOn)}
                  className={`w-full py-4 rounded-2xl font-bold text-sm tracking-widest transition-all border-2 ${
                    sirenOn 
                      ? 'bg-red-500 text-white border-red-500 animate-pulse shadow-[0_0_30px_rgba(239,68,68,0.5)]' 
                      : 'bg-red-500/10 text-red-500 border-red-500/30'
                  }`}
                >
                  {sirenOn ? 'MATIKAN SIRENE' : 'AKTIFKAN SIRENE'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'Architecture' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-1 h-6 bg-blue-500 rounded-full" />
                <h2 className="font-bold text-lg">Diagram Arsitektur</h2>
                <div className="flex-1 h-px bg-border" />
              </div>

              <div className="space-y-4">
                {[
                  { title: 'Layer 1: Sensor Layer', nodes: ['CCTV', 'PIR', 'Thermal', 'Audio', 'Seismik'], color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/30' },
                  { title: 'Layer 2: Data Collection', nodes: ['IoT Gateway', 'Cloud Server'], color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
                  { title: 'Layer 3: AI Processing', nodes: ['CV', 'Audio Recog', 'Thermal Analysis'], color: 'text-purple-500', bg: 'bg-purple-500/10', border: 'border-purple-500/30' },
                  { title: 'Layer 4: Decision Engine', nodes: ['Threat Logic', 'Verification'], color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/30' },
                  { title: 'Layer 5: Output', nodes: ['Dashboard', 'WhatsApp', 'Siren'], color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/30' },
                ].map((layer, i) => (
                  <div key={i} className="space-y-2">
                    <div className={`p-4 rounded-2xl border ${layer.bg} ${layer.border}`}>
                      <div className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${layer.color}`}>{layer.title}</div>
                      <div className="flex flex-wrap gap-2">
                        {layer.nodes.map(node => (
                          <div key={node} className="px-3 py-1 bg-black/20 rounded-lg text-[10px] font-bold text-text-main border border-white/5">
                            {node}
                          </div>
                        ))}
                      </div>
                    </div>
                    {i < 4 && (
                      <div className="flex justify-center">
                        <ArrowDown className="w-4 h-4 text-text-muted" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'Reports' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-1 h-6 bg-purple-500 rounded-full" />
                <h2 className="font-bold text-lg">System Reports</h2>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Total Detections</p>
                  <p className="text-2xl font-bold text-text-main">{logs.length}</p>
                </div>
                <div className="bg-panel p-4 rounded-2xl border border-border card-shadow">
                  <p className="text-[10px] font-bold text-text-muted uppercase mb-1">Threat Level</p>
                  <p className={`text-2xl font-bold ${stats.warningCount > 5 ? 'text-red-500' : 'text-emerald-500'}`}>
                    {stats.warningCount > 5 ? 'HIGH' : 'STABLE'}
                  </p>
                </div>
              </div>

              {/* Export Button */}
              <button 
                onClick={() => {
                  if (userRole !== UserRole.ADMIN) {
                    alert('Permission Denied: Only Administrators can generate reports.');
                    return;
                  }
                  generateReport();
                }}
                className={`w-full py-4 bg-panel border border-border rounded-2xl card-shadow flex items-center justify-center gap-3 transition-all group ${userRole !== UserRole.ADMIN ? 'opacity-50 cursor-not-allowed' : 'hover:border-emerald-500'}`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                  userRole === UserRole.ADMIN 
                    ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white' 
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'
                }`}>
                  <BarChart3 className="w-6 h-6" />
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold uppercase tracking-tight">Generate HTML Report</p>
                  <p className="text-[10px] text-text-muted">
                    {userRole === UserRole.ADMIN ? 'Export current session data to standalone HTML' : 'Administrator access required'}
                  </p>
                </div>
              </button>

              {/* Data Table Preview */}
              <div className="bg-panel rounded-2xl border border-border card-shadow overflow-hidden">
                <div className="p-4 border-b border-border bg-zinc-50 dark:bg-zinc-800/50">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">Session Log Table</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="p-3 text-[9px] font-bold text-text-muted uppercase">Time</th>
                        <th className="p-3 text-[9px] font-bold text-text-muted uppercase">ID</th>
                        <th className="p-3 text-[9px] font-bold text-text-muted uppercase">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logs.slice(0, 10).map((log, i) => (
                        <tr key={i} className="border-b border-border last:border-0 hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition-colors">
                          <td className="p-3 text-[10px] font-mono">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                          <td className="p-3 text-[10px] font-mono">{log.sensor_id}</td>
                          <td className="p-3">
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${log.prediction === 'aman' ? 'bg-blue-100 text-blue-600' : 'bg-red-100 text-red-600'}`}>
                              {log.prediction.toUpperCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Drone' && (
            <div className="space-y-6">
              {userRole !== UserRole.ADMIN ? (
                <div className="bg-panel p-8 rounded-3xl border border-border card-shadow text-center space-y-4">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
                    <AlertTriangle className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold">Access Restricted</h3>
                    <p className="text-sm text-text-muted">You do not have permission to control UAV systems. Please contact an administrator for access.</p>
                  </div>
                  <button 
                    onClick={() => setActiveTab('Overview')}
                    className="px-6 py-2 bg-emerald-500 text-white text-xs font-bold uppercase rounded-full"
                  >
                    Return to Overview
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-1 h-6 bg-emerald-500 rounded-full" />
                    <h2 className="font-bold text-lg">UAV Remote Control</h2>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                  {/* Drone Viewport */}
                  <div className="bg-zinc-900 rounded-3xl border border-border card-shadow h-64 relative overflow-hidden flex items-center justify-center">
                    <div className="absolute inset-0 opacity-40 technical-grid" />
                    {isDroneFlying ? (
                      <div className="relative w-full h-full">
                        <img 
                          src={`https://picsum.photos/seed/drone_view/800/600?blur=1`} 
                          className="w-full h-full object-cover opacity-60"
                          alt="Drone Feed"
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-32 h-32 border-2 border-emerald-500/50 rounded-full flex items-center justify-center">
                            <div className="w-1 h-1 bg-emerald-500 rounded-full" />
                            <div className="absolute w-full h-px bg-emerald-500/30" />
                            <div className="absolute h-full w-px bg-emerald-500/30" />
                          </div>
                        </div>
                        {/* Telemetry Overlay */}
                        <div className="absolute top-4 left-4 space-y-1">
                          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md px-2 py-1 rounded text-[10px] font-mono text-white">
                            <Battery className={`w-3 h-3 ${droneBattery < 20 ? 'text-red-500' : 'text-emerald-500'}`} />
                            {droneBattery}%
                          </div>
                          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md px-2 py-1 rounded text-[10px] font-mono text-white">
                            <Navigation className="w-3 h-3 text-blue-500" />
                            {droneAlt}m
                          </div>
                        </div>
                        <div className="absolute top-4 right-4 flex gap-2">
                           <div className="bg-black/40 backdrop-blur-md px-2 py-1 rounded text-[10px] font-mono text-emerald-500 flex items-center gap-1">
                            <Wifi className="w-3 h-3" /> 4G LINK
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center space-y-3 z-10">
                        <Video className="w-12 h-12 text-zinc-700 mx-auto" />
                        <p className="text-xs font-bold uppercase text-zinc-500 tracking-widest">Feed Offline</p>
                        <button 
                          onClick={() => {
                            setIsDroneFlying(true);
                            setDroneAlt(15);
                          }}
                          className="px-6 py-2 bg-emerald-500 text-white text-xs font-bold uppercase rounded-full shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 transition-all"
                        >
                          Initialize Takeoff
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Controls */}
                  <div className="grid grid-cols-2 gap-6">
                    {/* Live Telemetry */}
                    <div className="bg-panel p-6 rounded-3xl border border-border card-shadow space-y-4">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Live Telemetry</p>
                        <div className="flex items-center gap-1">
                          <div className={`w-1.5 h-1.5 rounded-full ${isDroneFlying ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`} />
                          <span className="text-[9px] font-mono text-text-muted uppercase">{isDroneFlying ? 'Streaming' : 'Idle'}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        <div className="p-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-border flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-blue-500" />
                            <span className="text-[10px] font-bold text-text-muted uppercase">Coordinates</span>
                          </div>
                          <span className="text-[10px] font-mono">{dronePos[0].toFixed(6)}, {dronePos[1].toFixed(6)}</span>
                        </div>

                        <div className="p-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-border flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Battery className={`w-3.5 h-3.5 ${droneBattery < 20 ? 'text-red-500' : 'text-emerald-500'}`} />
                            <span className="text-[10px] font-bold text-text-muted uppercase">Battery</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-12 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${droneBattery}%` }}
                                className={`h-full ${droneBattery < 20 ? 'bg-red-500' : 'bg-emerald-500'}`}
                              />
                            </div>
                            <span className="text-[10px] font-mono">{Math.floor(droneBattery)}%</span>
                          </div>
                        </div>

                        <div className="p-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-border flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Navigation className="w-3.5 h-3.5 text-purple-500" />
                            <span className="text-[10px] font-bold text-text-muted uppercase">Altitude</span>
                          </div>
                          <span className="text-[10px] font-mono">{droneAlt}m AGL</span>
                        </div>

                        <div className="p-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-border flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Signal className="w-3.5 h-3.5 text-amber-500" />
                            <span className="text-[10px] font-bold text-text-muted uppercase">Signal</span>
                          </div>
                          <div className="flex gap-0.5 items-end h-3">
                            {[1, 2, 3, 4].map(i => (
                              <div key={i} className={`w-1 rounded-t-sm ${i <= 3 ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700'}`} style={{ height: `${i * 25}%` }} />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Mode Selection & Waypoints */}
                    <div className="bg-panel p-6 rounded-3xl border border-border card-shadow space-y-4">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Flight Mode</p>
                        <div className="flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-lg">
                          <button 
                            onClick={() => setIsAutonomous(false)}
                            className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${!isAutonomous ? 'bg-panel shadow-sm text-text-main' : 'text-text-muted'}`}
                          >
                            Manual
                          </button>
                          <button 
                            onClick={() => setIsAutonomous(true)}
                            className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${isAutonomous ? 'bg-panel shadow-sm text-text-main' : 'text-text-muted'}`}
                          >
                            Auto
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Patrol Waypoints</p>
                          <button 
                            onClick={() => setIsPlacingWaypoints(!isPlacingWaypoints)}
                            className={`text-[9px] font-bold px-2 py-0.5 rounded transition-all ${isPlacingWaypoints ? 'bg-emerald-500 text-white' : 'bg-zinc-100 dark:bg-zinc-800 text-text-muted'}`}
                          >
                            {isPlacingWaypoints ? 'Click Map to Add' : 'Enable Map Click'}
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={addWaypoint}
                            className="flex-1 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-[10px] font-bold uppercase hover:bg-emerald-500 hover:text-white transition-all"
                          >
                            Add WP
                          </button>
                          <button 
                            onClick={saveCurrentPath}
                            className="flex-1 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-[10px] font-bold uppercase hover:bg-blue-500 hover:text-white transition-all"
                          >
                            Save Path
                          </button>
                          <button 
                            onClick={clearWaypoints}
                            className="flex-1 py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl text-[10px] font-bold uppercase hover:bg-red-500 hover:text-white transition-all"
                          >
                            Clear
                          </button>
                        </div>
                        
                        {savedPaths.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[9px] font-bold text-text-muted uppercase tracking-widest">Saved Paths</p>
                            <div className="flex gap-1 overflow-x-auto custom-scrollbar pb-1">
                              {savedPaths.map((path, i) => (
                                <div key={i} className="flex shrink-0 items-center bg-zinc-100 dark:bg-zinc-800 rounded border border-border overflow-hidden">
                                  <button 
                                    onClick={() => loadPath(path)}
                                    className="px-2 py-1 text-[9px] font-bold hover:bg-emerald-500/10 transition-all border-r border-border"
                                  >
                                    {path.name}
                                  </button>
                                  <button 
                                    onClick={() => deletePath(i)}
                                    className="px-1.5 py-1 text-[9px] text-red-500 hover:bg-red-500/10 transition-all"
                                  >
                                    &times;
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="max-h-24 overflow-y-auto custom-scrollbar space-y-1">
                          {waypoints.map((wp, i) => (
                            <div key={i} className="flex items-center justify-between p-2 bg-zinc-50 dark:bg-zinc-900/50 rounded-lg border border-border text-[9px] font-mono">
                              <span className="text-emerald-500 font-bold">WP {i + 1}</span>
                              <span>{wp[0].toFixed(4)}, {wp[1].toFixed(4)}</span>
                            </div>
                          ))}
                          {waypoints.length === 0 && <p className="text-[9px] text-text-muted italic text-center py-2">No waypoints set</p>}
                        </div>
                      </div>
                    </div>

                    {/* Movement Joystick */}
                    <div className={`bg-panel p-6 rounded-3xl border border-border card-shadow flex flex-col items-center transition-opacity ${isAutonomous ? 'opacity-50 pointer-events-none' : ''}`}>
                      <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest mb-4">Directional</p>
                      <div className="grid grid-cols-3 gap-2">
                        <div />
                        <button 
                          onMouseDown={() => moveDrone(0.001, 0)}
                          className="w-10 h-10 bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-all active:scale-95"
                        >
                          <ArrowUp className="w-5 h-5" />
                        </button>
                        <div />
                        <button 
                          onMouseDown={() => moveDrone(0, -0.001)}
                          className="w-10 h-10 bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-all active:scale-95"
                        >
                          <RotateCcw className="w-5 h-5 -rotate-90" />
                        </button>
                        <button 
                           onClick={() => setIsDroneFlying(false)}
                           className="w-10 h-10 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-xl flex items-center justify-center hover:bg-red-600 hover:text-white transition-all active:scale-95"
                        >
                          <AlertTriangle className="w-5 h-5" />
                        </button>
                        <button 
                          onMouseDown={() => moveDrone(0, 0.001)}
                          className="w-10 h-10 bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-all active:scale-95"
                        >
                          <RotateCcw className="w-5 h-5 rotate-90" />
                        </button>
                        <div />
                        <button 
                          onMouseDown={() => moveDrone(-0.001, 0)}
                          className="w-10 h-10 bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center hover:bg-emerald-500 hover:text-white transition-all active:scale-95"
                        >
                          <ArrowDown className="w-5 h-5" />
                        </button>
                        <div />
                      </div>
                    </div>
                  </div>

                  {/* Altitude & Action */}
                  <div className="grid grid-cols-2 gap-6">
                    <div className="bg-panel p-6 rounded-3xl border border-border card-shadow flex flex-col items-center justify-between">
                      <div className="w-full space-y-4">
                        <p className="text-[10px] font-bold text-center text-text-muted uppercase tracking-widest">Altitude</p>
                        <div className="flex flex-col items-center gap-2">
                          <button 
                            onClick={() => setDroneAlt(prev => Math.min(prev + 5, 120))}
                            className="w-full py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center hover:bg-blue-500 hover:text-white transition-all"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <div className="text-xl font-bold font-mono">{droneAlt}m</div>
                          <button 
                            onClick={() => setDroneAlt(prev => Math.max(prev - 5, 0))}
                            className="w-full py-2 bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center hover:bg-blue-500 hover:text-white transition-all"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-panel p-6 rounded-3xl border border-border card-shadow flex flex-col items-center justify-center">
                       <button 
                        onClick={() => {
                          if (isDroneFlying) {
                            setIsDroneFlying(false);
                            setDroneAlt(0);
                          } else {
                            setIsDroneFlying(true);
                            setDroneAlt(15);
                          }
                        }}
                        className={`w-full py-6 rounded-2xl text-[10px] font-bold uppercase tracking-widest transition-all ${
                          isDroneFlying ? 'bg-red-500 text-white shadow-lg shadow-red-500/20' : 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                        }`}
                      >
                        {isDroneFlying ? 'Emergency Land' : 'Take Off'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Latest Activity (Only on Overview) */}
          {activeTab === 'Overview' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-1 h-6 bg-blue-500 rounded-full" />
                <h2 className="font-bold text-lg">5 Latest Activity</h2>
                <div className="flex-1 h-px bg-border" />
              </div>

              <div className="space-y-3">
                {logs.slice(0, 5).map((log, i) => (
                  <motion.div 
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="bg-panel p-4 rounded-2xl border border-border card-shadow flex items-center gap-4 group hover:border-emerald-500/50 transition-all cursor-pointer"
                  >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                      log.prediction === 'aman' ? 'bg-blue-100 text-blue-600' : 'bg-red-100 text-red-600'
                    }`}>
                      <Activity className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-bold uppercase tracking-tight">{log.prediction} Detected</span>
                        <span className="text-[10px] text-text-muted">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-[10px] text-text-muted truncate">Sensor {log.sensor_id} reported activity at Sector 4</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-emerald-500 transition-colors" />
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Nav */}
        <nav className="fixed bottom-0 left-0 right-0 bg-panel/80 backdrop-blur-lg border-t border-border px-4 py-3 z-50 flex justify-between items-center max-w-[500px] mx-auto">
          <button 
            onClick={() => setActiveTab('Overview')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'Overview' ? 'text-emerald-500' : 'text-text-muted hover:text-text-main'}`}
          >
            <House className="w-5 h-5" />
            <span className="text-[9px] font-bold">Home</span>
          </button>
          <button 
            onClick={() => setActiveTab('Monitoring')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'Monitoring' ? 'text-emerald-500' : 'text-text-muted hover:text-text-main'}`}
          >
            <Eye className="w-5 h-5" />
            <span className="text-[9px] font-bold">Live</span>
          </button>
          <button 
            onClick={() => setActiveTab('AI Engine')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'AI Engine' ? 'text-emerald-500' : 'text-text-muted hover:text-text-main'}`}
          >
            <Zap className="w-5 h-5" />
            <span className="text-[9px] font-bold">AI</span>
          </button>
          <button 
            onClick={() => setActiveTab('Drone')}
            className={`flex flex-col items-center gap-1 relative ${activeTab === 'Drone' ? 'text-emerald-500' : 'text-text-muted hover:text-text-main'}`}
          >
            <Plane className="w-5 h-5" />
            <span className="text-[9px] font-bold">Drone</span>
            {userRole !== UserRole.ADMIN && (
              <div className="absolute -top-1 -right-1">
                <ShieldCheck className="w-3 h-3 text-red-500" />
              </div>
            )}
          </button>
          <button 
            onClick={() => setActiveTab('Alerts')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'Alerts' ? 'text-emerald-500' : 'text-text-muted hover:text-text-main'}`}
          >
            <Bell className="w-5 h-5" />
            <span className="text-[9px] font-bold">Alerts</span>
          </button>
          <button 
            onClick={() => setActiveTab('Reports')}
            className={`flex flex-col items-center gap-1 ${activeTab === 'Reports' ? 'text-emerald-500' : 'text-text-muted hover:text-text-main'}`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[9px] font-bold">Data</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
