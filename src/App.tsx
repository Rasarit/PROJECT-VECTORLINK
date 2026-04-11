/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Bluetooth, 
  BluetoothOff, 
  Wifi, 
  MessageSquare, 
  Settings, 
  Home, 
  Navigation, 
  Palette, 
  ChevronRight, 
  RefreshCw, 
  Clock, 
  Thermometer, 
  Ruler,
  Send,
  Plus,
  AlertCircle,
  X,
  Check,
  Image as ImageIcon,
  Upload,
  Eraser,
  PenTool,
  Brush,
  Download,
  BatteryMedium,
  Music,
  Play,
  Pause,
  SkipForward,
  SkipBack
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
type Tab = 'home' | 'nav' | 'tools' | 'settings';

interface AppSource {
  id: string;
  name: string;
  icon: string;
  enabled: boolean;
}

const APP_SOURCES: AppSource[] = [
  { id: 'gmaps', name: 'Google Maps', icon: '📍', enabled: true },
  { id: 'mapple', name: 'Mapple', icon: '🗺️', enabled: false },
  { id: 'osm', name: 'OpenStreetMap', icon: '🚲', enabled: false },
  { id: 'waze', name: 'Waze', icon: '🚙', enabled: false },
];

const EMOTES = [
  { id: 's1', name: 'Shinchan Laugh', char: 'Shinchan', action: 'Laugh', img: 'https://picsum.photos/seed/shin1/200' },
  { id: 's2', name: 'Shinchan Dance', char: 'Shinchan', action: 'Dance', img: 'https://picsum.photos/seed/shin2/200' },
  { id: 'b1', name: 'Ben10 Transform', char: 'Ben10', action: 'Transform', img: 'https://picsum.photos/seed/ben1/200' },
  { id: 'b2', name: 'Four Arms Punch', char: 'Ben10 Alien', action: 'Punch', img: 'https://picsum.photos/seed/ben2/200' },
  { id: 'd1', name: 'Doraemon Fly', char: 'Doraemon', action: 'Fly', img: 'https://picsum.photos/seed/dor1/200' },
  { id: 'd2', name: 'Doraemon Gadget', char: 'Doraemon', action: 'Gadget', img: 'https://picsum.photos/seed/dor2/200' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [isConnected, setIsConnected] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [message, setMessage] = useState('');
  
  // Modals
  const [showDraw, setShowDraw] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const [showImageUpload, setShowImageUpload] = useState(false);
  const [isSyncingMap, setIsSyncingMap] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);

  // Settings State
  const [is24h, setIs24h] = useState(true);
  const [isCelsius, setIsCelsius] = useState(true);
  const [isMetric, setIsMetric] = useState(true);
  const [selectedApps, setSelectedApps] = useState<string[]>(['gmaps']);
  const [isPlaying, setIsPlaying] = useState(false);

  // Nav Simulator State
  const [navSignal, setNavSignal] = useState('Straight');
  const [navDistance, setNavDistance] = useState('150m');
  const [navSpeed, setNavSpeed] = useState('45 km/h');
  const [navStreet, setNavStreet] = useState('Main St');

  // Real Bluetooth Web API
  const handleScan = async () => {
    setIsScanning(true);
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: 'Vector' }, { namePrefix: 'vector' }],
        optionalServices: ['generic_access'] // Example generic service, usually you'd need the specific UUID here
      });

      const server = await device.gatt?.connect();
      if (server) {
        setIsConnected(true);
        device.addEventListener('gattserverdisconnected', () => {
          setIsConnected(false);
        });
      }
    } catch (error) {
      console.error("Bluetooth connection failed", error);
      alert("Failed to connect: " + error);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSyncMap = () => {
    setIsSyncingMap(true);
    setSyncProgress(0);
    const interval = setInterval(() => {
      setSyncProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => setIsSyncingMap(false), 1000);
          return 100;
        }
        return prev + 5;
      });
    }, 100);
  };

  const toggleApp = (id: string) => {
    setSelectedApps(prev => 
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]
    );
  };

  return (
    <div className="flex flex-col h-screen bg-black text-gray-100 font-sans selection:bg-blue-500/30">
      {/* Status Bar Area */}
      <div className="h-8 flex items-center justify-between px-6 pt-2 text-[10px] font-black text-gray-500 uppercase tracking-widest">
        <span>VectorLink 1.0</span>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 text-gray-400">
            <BatteryMedium size={12} />
            <span>85%</span>
          </div>
          <div className="flex items-center gap-2">
            {isConnected ? (
              <span className="text-emerald-500 flex items-center gap-1">
                <Bluetooth size={10} /> Connected
              </span>
            ) : (
              <span className="text-red-500 flex items-center gap-1">
                <BluetoothOff size={10} /> Disconnected
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-4 py-6 pb-24">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <header className="mb-8">
                <h1 className="text-4xl font-black tracking-tighter uppercase italic">VectorLink</h1>
                <p className="text-gray-500 mt-1 font-medium">Device Controller v1.0</p>
              </header>

              {/* Connection Status Card */}
              <div className={`p-6 rounded-[2rem] border transition-all duration-500 ${isConnected ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-gray-900 border-gray-800'}`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className={`p-4 rounded-2xl ${isConnected ? 'bg-emerald-500 text-black' : 'bg-gray-800 text-gray-400'}`}>
                      {isConnected ? <Bluetooth size={28} /> : <BluetoothOff size={28} />}
                    </div>
                    <div>
                      <h3 className="font-black text-xl tracking-tight">{isConnected ? 'ESP32-VECTOR' : 'No Device'}</h3>
                      <p className="text-sm text-gray-500 font-medium">{isConnected ? 'Signal: Strong' : 'Not connected'}</p>
                    </div>
                  </div>
                  {!isConnected && (
                    <button 
                      onClick={handleScan}
                      disabled={isScanning}
                      className="bg-white text-black px-5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-transform disabled:opacity-50"
                    >
                      {isScanning ? 'Scanning...' : 'Connect'}
                    </button>
                  )}
                </div>
              </div>

              {/* Music Controller Card */}
              <div className="bg-gray-900 border border-gray-800 rounded-[2rem] p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                  <Music size={120} />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-pink-500/10 text-pink-500 rounded-xl">
                      <Music size={20} />
                    </div>
                    <div>
                      <h4 className="font-black tracking-tight text-sm">Now Playing</h4>
                      <p className="text-xs text-gray-500 font-medium truncate w-48">Synthwave Boy - Cyber Drive</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-6">
                    <button className="p-3 text-gray-400 hover:text-white active:scale-90 transition-all">
                      <SkipBack size={24} fill="currentColor" />
                    </button>
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="p-4 bg-white text-black rounded-full active:scale-90 transition-all shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                    >
                      {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="ml-1" />}
                    </button>
                    <button className="p-3 text-gray-400 hover:text-white active:scale-90 transition-all">
                      <SkipForward size={24} fill="currentColor" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Cards */}
              <div className="grid grid-cols-1 gap-4">
                <button 
                  onClick={handleSyncMap}
                  disabled={isSyncingMap}
                  className="flex flex-col p-6 bg-gray-900 border border-gray-800 rounded-[2rem] active:bg-gray-800 transition-colors group relative overflow-hidden"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-500/10 text-blue-500 rounded-2xl group-active:scale-90 transition-transform">
                        <Wifi size={24} />
                      </div>
                      <div className="text-left">
                        <h3 className="font-black tracking-tight">Sync Offline Map</h3>
                        <p className="text-sm text-gray-500 font-medium">Upload India Map to ESP32</p>
                      </div>
                    </div>
                    <ChevronRight className="text-gray-700" />
                  </div>
                  
                  {isSyncingMap && (
                    <div className="mt-4 w-full h-1.5 bg-black rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${syncProgress}%` }}
                        className="h-full bg-blue-500"
                      />
                    </div>
                  )}
                </button>

                <button className="flex items-center justify-between p-6 bg-gray-900 border border-gray-800 rounded-[2rem] active:bg-gray-800 transition-colors group">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-500/10 text-purple-500 rounded-2xl group-active:scale-90 transition-transform">
                      <RefreshCw size={24} />
                    </div>
                    <div className="text-left">
                      <h3 className="font-black tracking-tight">Sync Firmware</h3>
                      <p className="text-sm text-gray-500 font-medium">Check for updates</p>
                    </div>
                  </div>
                  <ChevronRight className="text-gray-700" />
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === 'nav' && (
            <motion.div
              key="nav"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <header className="mb-8">
                <h1 className="text-4xl font-black tracking-tighter uppercase italic">Navigation</h1>
                <p className="text-gray-500 mt-1 font-medium">Notification Relay Sources</p>
              </header>

              {/* App Selection List */}
              <div className="space-y-3">
                <h3 className="font-black text-gray-500 uppercase text-[10px] tracking-[0.2em] px-2">Select Map Sources</h3>
                <div className="bg-gray-900 border border-gray-800 rounded-[2rem] overflow-hidden">
                  {APP_SOURCES.map((app) => (
                    <button 
                      key={app.id}
                      onClick={() => toggleApp(app.id)}
                      className="w-full flex items-center justify-between p-5 active:bg-gray-800 transition-colors border-b border-gray-800 last:border-0"
                    >
                      <div className="flex items-center gap-4">
                        <span className="text-2xl">{app.icon}</span>
                        <span className="font-bold tracking-tight">{app.name}</span>
                      </div>
                      <div className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${selectedApps.includes(app.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-700'}`}>
                        {selectedApps.includes(app.id) && <Check size={14} className="text-white" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Navigation Simulator Card */}
              <div className="bg-gray-900 border border-gray-800 rounded-[2rem] p-6 space-y-4">
                <h3 className="font-black text-gray-500 uppercase text-[10px] tracking-[0.2em]">Navigation Simulator</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Turn Signal</label>
                    <select
                      value={navSignal}
                      onChange={(e) => setNavSignal(e.target.value)}
                      className="w-full bg-black border border-gray-800 rounded-2xl py-3 px-4 focus:outline-none focus:border-blue-500 transition-colors font-bold text-white appearance-none"
                    >
                      <option>Straight</option>
                      <option>Left</option>
                      <option>Right</option>
                      <option>Slight Left</option>
                      <option>Slight Right</option>
                      <option>U-Turn</option>
                      <option>Destination Reached</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Distance</label>
                      <input
                        type="text"
                        value={navDistance}
                        onChange={(e) => setNavDistance(e.target.value)}
                        placeholder="e.g. 150m"
                        className="w-full bg-black border border-gray-800 rounded-2xl py-3 px-4 focus:outline-none focus:border-blue-500 transition-colors font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Speed</label>
                      <input
                        type="text"
                        value={navSpeed}
                        onChange={(e) => setNavSpeed(e.target.value)}
                        placeholder="e.g. 45 km/h"
                        className="w-full bg-black border border-gray-800 rounded-2xl py-3 px-4 focus:outline-none focus:border-blue-500 transition-colors font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-1">Street Name</label>
                    <input
                      type="text"
                      value={navStreet}
                      onChange={(e) => setNavStreet(e.target.value)}
                      placeholder="e.g. Main St"
                      className="w-full bg-black border border-gray-800 rounded-2xl py-3 px-4 focus:outline-none focus:border-blue-500 transition-colors font-bold"
                    />
                  </div>
                  <button 
                    onClick={() => {
                      const payload = JSON.stringify({
                        type: 'nav',
                        signal: navSignal,
                        distance: navDistance,
                        speed: navSpeed,
                        street: navStreet
                      });
                      if (!isConnected) {
                        alert(`Not connected. Mock sending:\n${payload}`);
                      } else {
                        // TODO: get specific write characteristic and write payload
                        alert(`Sent to ESP32 Vector:\n${payload}`);
                      }
                    }}
                    className="w-full mt-4 flex items-center justify-center gap-2 bg-blue-500 text-white rounded-2xl py-4 font-black uppercase tracking-widest text-xs active:scale-95 transition-transform"
                  >
                    <Send size={16} /> Send Nav Data
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'tools' && (
            <motion.div
              key="tools"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <header className="mb-8">
                <h1 className="text-4xl font-black tracking-tighter uppercase italic">Tools</h1>
                <p className="text-gray-500 mt-1 font-medium">Custom Content Engine</p>
              </header>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setShowDraw(true)}
                  className="aspect-square bg-gray-900 border border-gray-800 rounded-[2rem] p-6 flex flex-col items-center justify-center gap-4 active:bg-gray-800 transition-colors group"
                >
                  <div className="p-4 bg-indigo-500/10 text-indigo-500 rounded-2xl group-active:scale-90 transition-transform">
                    <Palette size={32} />
                  </div>
                  <span className="font-black uppercase text-xs tracking-widest">Draw</span>
                </button>
                <button 
                  onClick={() => setShowEmotes(true)}
                  className="aspect-square bg-gray-900 border border-gray-800 rounded-[2rem] p-6 flex flex-col items-center justify-center gap-4 active:bg-gray-800 transition-colors group"
                >
                  <div className="p-4 bg-yellow-500/10 text-yellow-500 rounded-2xl group-active:scale-90 transition-transform">
                    <Plus size={32} />
                  </div>
                  <span className="font-black uppercase text-xs tracking-widest">Emotes</span>
                </button>
                <button 
                  onClick={() => setShowImageUpload(true)}
                  className="aspect-square bg-gray-900 border border-gray-800 rounded-[2rem] p-6 flex flex-col items-center justify-center gap-4 active:bg-gray-800 transition-colors group col-span-2"
                >
                  <div className="p-4 bg-emerald-500/10 text-emerald-500 rounded-2xl group-active:scale-90 transition-transform">
                    <ImageIcon size={32} />
                  </div>
                  <span className="font-black uppercase text-xs tracking-widest">Upload Picture</span>
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <header className="mb-8">
                <h1 className="text-4xl font-black tracking-tighter uppercase italic">Settings</h1>
                <p className="text-gray-500 mt-1 font-medium">System Configuration</p>
              </header>

              <div className="bg-gray-900 border border-gray-800 rounded-[2rem] overflow-hidden divide-y divide-gray-800">
                <SettingToggle icon={<Clock size={20} />} label="Time Format" options={['12H', '24H']} active={is24h ? '24H' : '12H'} onSelect={(v) => setIs24h(v === '24H')} />
                <SettingToggle icon={<Thermometer size={20} />} label="Temperature" options={['°C', '°F']} active={isCelsius ? '°C' : '°F'} onSelect={(v) => setIsCelsius(v === '°C')} />
                <SettingToggle icon={<Ruler size={20} />} label="Distance Units" options={['Metric', 'Imp']} active={isMetric ? 'Metric' : 'Imp'} onSelect={(v) => setIsMetric(v === 'Metric')} />
              </div>

              <button className="w-full py-6 bg-red-500/10 text-red-500 border border-red-500/20 rounded-[2rem] font-black uppercase tracking-widest text-xs active:bg-red-500/20 transition-colors">
                Reset Device
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Modals */}
      <AnimatePresence>
        {showDraw && <DrawModal onClose={() => setShowDraw(false)} />}
        {showEmotes && <EmotesModal onClose={() => setShowEmotes(false)} />}
        {showImageUpload && <ImageUploadModal onClose={() => setShowImageUpload(false)} />}
      </AnimatePresence>

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 bg-black/80 backdrop-blur-xl border-t border-gray-900 px-6 py-4 flex justify-between items-center z-50">
        <NavButton active={activeTab === 'home'} onClick={() => setActiveTab('home')} icon={<Home size={24} />} label="Home" />
        <NavButton active={activeTab === 'nav'} onClick={() => setActiveTab('nav')} icon={<Navigation size={24} />} label="Nav" />
        <NavButton active={activeTab === 'tools'} onClick={() => setActiveTab('tools')} icon={<Palette size={24} />} label="Tools" />
        <NavButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} icon={<Settings size={24} />} label="Settings" />
      </nav>
    </div>
  );
}

// --- Components ---

function SettingToggle({ icon, label, options, active, onSelect }: { icon: any, label: string, options: string[], active: string, onSelect: (v: string) => void }) {
  return (
    <div className="p-6 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="text-gray-500">{icon}</div>
        <span className="font-bold tracking-tight">{label}</span>
      </div>
      <div className="flex bg-black p-1 rounded-xl">
        {options.map(opt => (
          <button 
            key={opt}
            onClick={() => onSelect(opt)}
            className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors ${active === opt ? 'bg-gray-800 text-white' : 'text-gray-600'}`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center gap-1 transition-all duration-300 ${active ? 'text-white scale-110' : 'text-gray-600'}`}>
      <div className={`p-1.5 rounded-xl transition-colors ${active ? 'bg-white/10' : ''}`}>{icon}</div>
      <span className="text-[9px] font-black uppercase tracking-widest">{label}</span>
      {active && <motion.div layoutId="nav-dot" className="w-1 h-1 bg-white rounded-full mt-1" />}
    </button>
  );
}

// --- Modal Components ---

function DrawModal({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState('#3b82f6');
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<'pen' | 'brush' | 'eraser'>('pen');

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const ctx = canvasRef.current?.getContext('2d');
    ctx?.beginPath();
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = ('touches' in e ? e.touches[0].clientY : e.clientY) - rect.top;

    ctx.lineWidth = tool === 'brush' ? 15 : tool === 'eraser' ? 30 : 5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = tool === 'eraser' ? '#000000' : color;

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-[100] bg-black p-4 flex flex-col"
    >
      <div className="flex items-center justify-between mb-6">
        <button onClick={onClose} className="p-3 bg-gray-900 rounded-2xl"><X size={24} /></button>
        <h2 className="font-black uppercase tracking-widest italic">VectorPaint</h2>
        <button onClick={() => { alert('Pushed to ESP32!'); onClose(); }} className="px-6 py-3 bg-blue-500 text-white rounded-2xl font-black uppercase tracking-widest text-xs">Push</button>
      </div>

      <div className="flex-1 bg-black border-2 border-gray-900 rounded-[2rem] overflow-hidden touch-none">
        <canvas 
          ref={canvasRef}
          width={400}
          height={600}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-full cursor-crosshair"
        />
      </div>

      <div className="mt-6 space-y-6">
        {/* Tool Selection */}
        <div className="flex justify-center gap-4">
          <button onClick={() => setTool('pen')} className={`p-4 rounded-2xl ${tool === 'pen' ? 'bg-blue-500 text-white' : 'bg-gray-900 text-gray-500'}`}><PenTool size={24} /></button>
          <button onClick={() => setTool('brush')} className={`p-4 rounded-2xl ${tool === 'brush' ? 'bg-blue-500 text-white' : 'bg-gray-900 text-gray-500'}`}><Brush size={24} /></button>
          <button onClick={() => setTool('eraser')} className={`p-4 rounded-2xl ${tool === 'eraser' ? 'bg-blue-500 text-white' : 'bg-gray-900 text-gray-500'}`}><Eraser size={24} /></button>
          <button onClick={clear} className="p-4 bg-gray-900 text-red-500 rounded-2xl"><RefreshCw size={24} /></button>
        </div>

        {/* Color Selection */}
        <div className="flex justify-center gap-3">
          {['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#ffffff'].map(c => (
            <button 
              key={c}
              onClick={() => { setColor(c); setTool('pen'); }}
              className={`w-10 h-10 rounded-full border-2 ${color === c ? 'border-white scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function EmotesModal({ onClose }: { onClose: () => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 100 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 100 }}
      className="fixed inset-0 z-[100] bg-black p-4 overflow-y-auto"
    >
      <div className="flex items-center justify-between mb-8 sticky top-0 bg-black py-4 z-10">
        <button onClick={onClose} className="p-3 bg-gray-900 rounded-2xl"><X size={24} /></button>
        <h2 className="font-black uppercase tracking-widest italic">Emote Gallery</h2>
        <div className="w-12" />
      </div>

      <div className="grid grid-cols-2 gap-4 pb-12">
        {EMOTES.map(emote => (
          <button 
            key={emote.id}
            onClick={() => { alert(`Sending ${emote.name} to ESP32...`); onClose(); }}
            className="bg-gray-900 border border-gray-800 rounded-[2rem] p-4 flex flex-col gap-3 active:scale-95 transition-transform"
          >
            <img src={emote.img} alt={emote.name} className="w-full aspect-square object-cover rounded-2xl" referrerPolicy="no-referrer" />
            <div className="text-left">
              <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">{emote.char}</p>
              <h4 className="font-bold text-sm truncate">{emote.action}</h4>
            </div>
          </button>
        ))}
      </div>
    </motion.div>
  );
}

function ImageUploadModal({ onClose }: { onClose: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-[100] bg-black p-6 flex flex-col items-center justify-center"
    >
      <button onClick={onClose} className="absolute top-6 left-6 p-3 bg-gray-900 rounded-2xl"><X size={24} /></button>
      
      <div className="w-full max-w-sm space-y-8 text-center">
        <h2 className="text-3xl font-black uppercase tracking-tighter italic">Upload to ESP32</h2>
        
        <div className="aspect-square w-full bg-gray-900 border-2 border-dashed border-gray-800 rounded-[3rem] flex flex-col items-center justify-center overflow-hidden relative group">
          {preview ? (
            <img src={preview} alt="Preview" className="w-full h-full object-cover" />
          ) : (
            <>
              <Upload size={48} className="text-gray-700 mb-4" />
              <p className="text-gray-500 font-bold">Select image from gallery</p>
            </>
          )}
          <input 
            type="file" 
            accept="image/*"
            className="absolute inset-0 opacity-0 cursor-pointer"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) setPreview(URL.createObjectURL(file));
            }}
          />
        </div>

        <div className="space-y-3">
          <button 
            disabled={!preview}
            onClick={() => { alert('Image uploaded to ESP32!'); onClose(); }}
            className="w-full py-5 bg-blue-500 text-white rounded-[2rem] font-black uppercase tracking-widest text-xs disabled:opacity-50"
          >
            Push to Display
          </button>
          <p className="text-[10px] text-gray-600 font-bold uppercase tracking-widest">Max resolution: 240x240px</p>
        </div>
      </div>
    </motion.div>
  );
}
