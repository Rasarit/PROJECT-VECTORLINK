/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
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
  Plus,
  AlertCircle,
  X,
  Check,
  Image as ImageIcon,
  Upload,
  Eraser,
  PenTool,
  Brush,
  Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { BleClient } from '@capacitor-community/bluetooth-le';

// --- Types ---
type Tab = 'home' | 'nav' | 'tools' | 'settings';
type NavigationDirection = 'LEFT' | 'RIGHT' | 'STRAIGHT' | 'UTURN';

interface AppSource {
  id: string;
  name: string;
  icon: string;
  packageNames: string[];
}

interface NavigationNotification {
  packageName: string;
  title?: string;
  text?: string;
  timestamp: number;
}

interface NavigationNotificationsPlugin {
  hasAccess(): Promise<{ enabled: boolean }>;
  openSettings(): Promise<void>;
  setAllowedPackages(options: { packages: string[] }): Promise<void>;
  addListener(
    eventName: 'navigationNotification',
    listenerFunc: (notification: NavigationNotification) => void,
  ): Promise<PluginListenerHandle>;
}

interface ParsedNavigationInstruction {
  direction: NavigationDirection;
  distanceMeters: string;
  eta: string;
}

const NavigationNotifications = registerPlugin<NavigationNotificationsPlugin>('NavigationNotifications');
const VECTOR_SERVICE_UUID = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const VECTOR_NAV_CHARACTERISTIC_UUID = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

const APP_SOURCES: AppSource[] = [
  { id: 'gmaps', name: 'Google Maps', icon: '📍', packageNames: ['com.google.android.apps.maps'] },
  { id: 'mappls', name: 'Mappls', icon: '🗺️', packageNames: ['com.mmi.maps'] },
  { id: 'osmand', name: 'OsmAnd', icon: '🚲', packageNames: ['net.osmand', 'net.osmand.plus'] },
  { id: 'waze', name: 'Waze', icon: '🚙', packageNames: ['com.waze'] },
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
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectedDeviceName, setConnectedDeviceName] = useState<string | null>(null);
  const [bluetoothError, setBluetoothError] = useState<string | null>(null);
  const [notificationAccessEnabled, setNotificationAccessEnabled] = useState(false);
  const [notificationAccessError, setNotificationAccessError] = useState<string | null>(null);
  const [lastNavigationInstruction, setLastNavigationInstruction] = useState<string | null>(null);
  const [relayStatus, setRelayStatus] = useState('Waiting for navigation notification');
  const [relayError, setRelayError] = useState<string | null>(null);
  const [mapFile, setMapFile] = useState<File | null>(null);
  const [mapFileError, setMapFileError] = useState<string | null>(null);
  const mapFileInputRef = useRef<HTMLInputElement>(null);
  const scanTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bluetoothInitializedRef = useRef(false);
  const connectionAttemptRef = useRef(false);
  const connectedDeviceIdRef = useRef<string | null>(null);
  
  // Modals
  const [showDraw, setShowDraw] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const [showImageUpload, setShowImageUpload] = useState(false);

  // Settings State
  const [is24h, setIs24h] = useState(true);
  const [isCelsius, setIsCelsius] = useState(true);
  const [isMetric, setIsMetric] = useState(true);
  const [selectedApps, setSelectedApps] = useState<string[]>(['gmaps']);
  const selectedAppsRef = useRef(selectedApps);
  selectedAppsRef.current = selectedApps;

  const clearScanTimeout = () => {
    if (scanTimeoutRef.current !== null) {
      clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = null;
    }
  };

  const handleNavigationNotification = async (notification: NavigationNotification) => {
    const source = APP_SOURCES.find((app) => app.packageNames.includes(notification.packageName));
    if (!source || !selectedAppsRef.current.includes(source.id)) return;

    const instruction = parseNavigationInstruction(
      `${notification.title ?? ''}\n${notification.text ?? ''}`,
    );
    if (!instruction) return;

    setLastNavigationInstruction(`${source.name}: ${instruction.direction}`);
    setRelayError(null);
    if (instruction.direction === 'UTURN') {
      setRelayError('The current ESP32 sketch does not draw U-turn arrows.');
      return;
    }

    const deviceId = connectedDeviceIdRef.current;
    if (!deviceId) {
      setRelayStatus('Direction received; connect Vector to relay it.');
      return;
    }

    const time = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(notification.timestamp || Date.now()));
    const payload = `NAV:${instruction.direction}|${instruction.distanceMeters}|${instruction.eta}|--|${time}`;
    const bytes = new TextEncoder().encode(payload);
    const value = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    try {
      const mtu = await BleClient.getMtu(deviceId);
      if (bytes.byteLength > mtu - 3) {
        throw new Error(
          `Vector negotiated MTU ${mtu}. Add BLEDevice::setMTU(185) to the ESP32 sketch for this message.`,
        );
      }
      await BleClient.write(deviceId, VECTOR_SERVICE_UUID, VECTOR_NAV_CHARACTERISTIC_UUID, value);
      setRelayStatus(`Relayed from ${source.name} to Vector`);
    } catch (error) {
      setRelayError(`Could not relay direction: ${getErrorMessage(error)}`);
      setRelayStatus('Direction received, but Vector did not accept it.');
    }
  };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      setNotificationAccessError('Notification relay is available in the Android app.');
      return;
    }

    let active = true;
    let listener: PluginListenerHandle | null = null;

    const refreshNotificationAccess = async () => {
      try {
        const result = await NavigationNotifications.hasAccess();
        if (active) {
          setNotificationAccessEnabled(result.enabled);
          setNotificationAccessError(null);
        }
      } catch (error) {
        if (active) {
          setNotificationAccessError(`Could not check notification access: ${getErrorMessage(error)}`);
        }
      }
    };

    const refreshWhenForeground = () => {
      if (!document.hidden) void refreshNotificationAccess();
    };

    void refreshNotificationAccess();
    void NavigationNotifications.addListener('navigationNotification', (notification) => {
      if (active) void handleNavigationNotification(notification);
    }).then((handle) => {
      if (active) {
        listener = handle;
      } else {
        void handle.remove().catch((error) => console.error('Could not remove notification listener.', error));
      }
    }).catch((error) => {
      setNotificationAccessError(`Could not listen for navigation notifications: ${getErrorMessage(error)}`);
    });

    window.addEventListener('focus', refreshWhenForeground);
    document.addEventListener('visibilitychange', refreshWhenForeground);

    return () => {
      active = false;
      window.removeEventListener('focus', refreshWhenForeground);
      document.removeEventListener('visibilitychange', refreshWhenForeground);
      if (listener) {
        void listener.remove().catch((error) => console.error('Could not remove notification listener.', error));
      }
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const packages = APP_SOURCES
      .filter((app) => selectedApps.includes(app.id))
      .flatMap((app) => app.packageNames);
    void NavigationNotifications.setAllowedPackages({ packages }).catch((error) => {
      setNotificationAccessError(`Could not update notification sources: ${getErrorMessage(error)}`);
    });
  }, [selectedApps]);

  const handleConnect = async () => {
    if (isScanning || isConnecting) return;

    setBluetoothError(null);
    setIsScanning(true);
    connectionAttemptRef.current = false;

    try {
      if (!bluetoothInitializedRef.current) {
        await BleClient.initialize({ androidNeverForLocation: true });
        bluetoothInitializedRef.current = true;
      }

      if (!(await BleClient.isEnabled())) {
        await BleClient.requestEnable();
      }

      await BleClient.requestLEScan({}, (result) => {
        const deviceName = result.device.name?.trim();
        if (
          deviceName?.toLocaleLowerCase() !== 'vector' ||
          connectionAttemptRef.current
        ) {
          return;
        }

        connectionAttemptRef.current = true;
        clearScanTimeout();
        setIsConnecting(true);

        void (async () => {
          try {
            await BleClient.stopLEScan();
            setIsScanning(false);
            await BleClient.connect(result.device.deviceId, () => {
              connectionAttemptRef.current = false;
              connectedDeviceIdRef.current = null;
              setIsConnected(false);
              setConnectedDeviceName(null);
              setBluetoothError('Vector disconnected.');
            });
            connectedDeviceIdRef.current = result.device.deviceId;
            setConnectedDeviceName(deviceName);
            setIsConnected(true);
            setBluetoothError(null);
          } catch (error) {
            setIsConnected(false);
            setConnectedDeviceName(null);
            setBluetoothError(`Could not connect to Vector: ${getErrorMessage(error)}`);
          } finally {
            setIsScanning(false);
            setIsConnecting(false);
            connectionAttemptRef.current = false;
          }
        })();
      });

      if (!connectionAttemptRef.current) {
        scanTimeoutRef.current = setTimeout(() => {
          void (async () => {
            try {
              await BleClient.stopLEScan();
              setBluetoothError('No BLE device named “vector” was found.');
            } catch (error) {
              setBluetoothError(`Bluetooth scan failed: ${getErrorMessage(error)}`);
            } finally {
              setIsScanning(false);
              scanTimeoutRef.current = null;
            }
          })();
        }, 15000);
      }
    } catch (error) {
      clearScanTimeout();
      setIsScanning(false);
      setIsConnecting(false);
      setBluetoothError(`Bluetooth access failed: ${getErrorMessage(error)}`);
    }
  };

  const handleMapFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] ?? null;
    event.currentTarget.value = '';
    setMapFileError(null);

    if (file && !file.name.toLocaleLowerCase().endsWith('.pmtiles')) {
      setMapFile(null);
      setMapFileError('Choose a PMTiles file (.pmtiles).');
      return;
    }

    setMapFile(file);
  };

  const handleOpenNotificationSettings = async () => {
    if (!Capacitor.isNativePlatform()) {
      setNotificationAccessError('Open this screen in the Android app to grant notification access.');
      return;
    }

    try {
      await NavigationNotifications.openSettings();
    } catch (error) {
      setNotificationAccessError(`Could not open notification settings: ${getErrorMessage(error)}`);
    }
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
        <div className="flex items-center gap-2">
          {isConnected ? (
            <span className="text-emerald-500 flex items-center gap-1">
              <Bluetooth size={10} /> Connected
            </span>
          ) : isScanning || isConnecting ? (
            <span className="text-blue-400 flex items-center gap-1">
              <Bluetooth size={10} /> {isConnecting ? 'Connecting' : 'Scanning'}
            </span>
          ) : (
            <span className="text-red-500 flex items-center gap-1">
              <BluetoothOff size={10} /> Disconnected
            </span>
          )}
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
                      <h3 className="font-black text-xl tracking-tight">{isConnected ? connectedDeviceName : isConnecting ? 'Connecting to vector' : 'No Vector Device'}</h3>
                      <p className="text-sm text-gray-500 font-medium">{isConnected ? 'Bluetooth LE connected' : isScanning ? 'Searching for vector' : 'Not connected'}</p>
                    </div>
                  </div>
                  {!isConnected && (
                    <button 
                      onClick={handleConnect}
                      disabled={isScanning || isConnecting}
                      className="bg-white text-black px-5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-transform disabled:opacity-50"
                    >
                      {isConnecting ? 'Connecting...' : isScanning ? 'Scanning...' : 'Connect'}
                    </button>
                  )}
                </div>
                {bluetoothError && (
                  <p role="alert" className="text-sm text-amber-400 font-medium">{bluetoothError}</p>
                )}
              </div>

              {/* Action Cards */}
              <div className="grid grid-cols-1 gap-4">
                <div className="flex flex-col p-6 bg-gray-900 border border-gray-800 rounded-[2rem]">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-500/10 text-blue-500 rounded-2xl">
                      <Wifi size={24} />
                    </div>
                    <div className="text-left">
                      <h3 className="font-black tracking-tight">Sync Offline Map</h3>
                      <p className="text-sm text-gray-500 font-medium">Choose a PMTiles map file</p>
                    </div>
                  </div>

                  <input
                    ref={mapFileInputRef}
                    type="file"
                    accept=".pmtiles,application/vnd.pmtiles"
                    className="hidden"
                    onChange={handleMapFileChange}
                  />
                  <button
                    type="button"
                    onClick={() => mapFileInputRef.current?.click()}
                    className="mt-5 w-full rounded-2xl bg-white px-5 py-3 text-xs font-black uppercase tracking-widest text-black active:scale-95"
                  >
                    {mapFile ? 'Choose a different file' : 'Choose PMTiles file'}
                  </button>

                  {mapFile && (
                    <div className="mt-4 rounded-2xl bg-black/60 p-4">
                      <p className="break-all text-sm font-bold text-white">{mapFile.name}</p>
                      <p className="mt-1 text-xs text-gray-500">{formatFileSize(mapFile.size)}</p>
                    </div>
                  )}
                  {mapFileError && (
                    <p role="alert" className="mt-3 text-sm text-amber-400">{mapFileError}</p>
                  )}
                  <p className="mt-4 text-xs leading-relaxed text-gray-500">
                    {mapFile
                      ? 'The file is selected. The current ESP32 sketch only accepts NAV messages; PMTiles transfer needs firmware support to write the map to the SD card.'
                      : 'Select a .pmtiles file. The ESP32 firmware needs an SD-card map receiver before it can be transferred.'}
                  </p>
                </div>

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
                <p className="text-gray-500 mt-1 font-medium">Phone directions to the Vector display</p>
              </header>

              <div className="bg-gray-900 border border-gray-800 rounded-[2rem] p-6 space-y-4">
                <div>
                  <h3 className="font-black tracking-tight">
                    {notificationAccessEnabled ? 'Notification access enabled' : 'Notification access required'}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-500">
                    Android requires access to read navigation notifications. VectorLink relays notifications only from the apps selected below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenNotificationSettings}
                  className="w-full rounded-2xl bg-white px-5 py-3 text-xs font-black uppercase tracking-widest text-black active:scale-95"
                >
                  {notificationAccessEnabled ? 'Manage notification access' : 'Enable notification access'}
                </button>
                {notificationAccessError && (
                  <p role="alert" className="text-sm text-amber-400">{notificationAccessError}</p>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="font-black text-gray-500 uppercase text-[10px] tracking-[0.2em] px-2">Relay from these navigation apps</h3>
                <div className="bg-gray-900 border border-gray-800 rounded-[2rem] overflow-hidden">
                  {APP_SOURCES.map((app) => (
                    <button 
                      key={app.id}
                      onClick={() => toggleApp(app.id)}
                      aria-pressed={selectedApps.includes(app.id)}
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
                <p className="px-2 text-xs leading-relaxed text-gray-600">
                  Start navigation in a selected app. Directions are sent to Vector only while its BLE connection is active.
                </p>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-[2rem] p-6 space-y-2">
                <h3 className="font-black text-gray-500 uppercase text-[10px] tracking-[0.2em]">Last relay</h3>
                <p className="font-bold">{lastNavigationInstruction ?? 'No navigation direction received yet'}</p>
                <p className="text-sm text-gray-500">{relayStatus}</p>
                {relayError && <p role="alert" className="text-sm text-amber-400">{relayError}</p>}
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

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseNavigationInstruction(text: string): ParsedNavigationInstruction | null {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return null;

  let direction: NavigationDirection | null = null;
  if (/\b(?:u[\s-]?turn|turn around)\b/i.test(normalized)) {
    direction = 'UTURN';
  } else if (/\b(?:left|turn left|keep left|bear left)\b/i.test(normalized)) {
    direction = 'LEFT';
  } else if (/\b(?:right|turn right|keep right|bear right)\b/i.test(normalized)) {
    direction = 'RIGHT';
  } else if (/\b(?:straight|continue|proceed)\b/i.test(normalized)) {
    direction = 'STRAIGHT';
  }
  if (!direction) return null;

  const distanceMatch = /\b(\d+(?:[.,]\d+)?)\s*(km|kilometers?|kilometres?|mi|miles?|m|meters?|metres?|ft|feet)\b/i.exec(normalized);
  let distanceMeters = '--';
  if (distanceMatch) {
    const value = Number(distanceMatch[1].replace(',', '.'));
    const unit = distanceMatch[2].toLocaleLowerCase();
    const multiplier = unit === 'km' || unit.startsWith('kilometer') || unit.startsWith('kilometre')
      ? 1000
      : unit === 'mi' || unit.startsWith('mile')
        ? 1609.344
        : unit === 'ft' || unit.startsWith('feet')
          ? 0.3048
          : 1;
    distanceMeters = String(Math.round(value * multiplier));
  }

  const hourMinuteMatch = /\b(\d+)\s*(?:h|hr|hrs|hours?)(?:\s*(\d+)\s*(?:min|mins|minutes?))?\b/i.exec(normalized);
  const minuteMatch = /\b(\d+)\s*(?:min|mins|minutes?)\b/i.exec(normalized);
  const eta = hourMinuteMatch
    ? `${hourMinuteMatch[1]}h${hourMinuteMatch[2] ? ` ${hourMinuteMatch[2]}m` : ''}`
    : minuteMatch
      ? `${minuteMatch[1]} min`
      : '--';

  return { direction, distanceMeters, eta };
}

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
