'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  MapPin, Heart, Sparkles, Leaf, Sun, Gift, Flower2,
  User, LogIn, LogOut, Plus, X, Upload, Image as ImageIcon,
  Flag, Check, Trash2, Menu, ChevronLeft, ChevronRight,
  Globe, BookOpen, Settings
} from 'lucide-react';

// Dynamic import for map to avoid SSR issues
const MapContainer = dynamic(
  () => import('react-leaflet').then(mod => mod.MapContainer),
  { ssr: false }
);
const TileLayer = dynamic(
  () => import('react-leaflet').then(mod => mod.TileLayer),
  { ssr: false }
);
const Marker = dynamic(
  () => import('react-leaflet').then(mod => mod.Marker),
  { ssr: false }
);
const Popup = dynamic(
  () => import('react-leaflet').then(mod => mod.Popup),
  { ssr: false }
);
const useMapEvents = dynamic(
  () => import('react-leaflet').then(mod => mod.useMapEvents),
  { ssr: false }
);

// Emotion configuration
const EMOTIONS = [
  { name: 'love', icon: Heart, color: '#ef4444', label: 'Love' },
  { name: 'loss', icon: Sparkles, color: '#6366f1', label: 'Loss' },
  { name: 'growth', icon: Leaf, color: '#22c55e', label: 'Growth' },
  { name: 'joy', icon: Sun, color: '#f59e0b', label: 'Joy' },
  { name: 'gratitude', icon: Gift, color: '#ec4899', label: 'Gratitude' },
  { name: 'healing', icon: Flower2, color: '#14b8a6', label: 'Healing' },
];

const getEmotionColor = (emotions) => {
  if (!emotions || emotions.length === 0) return '#6366f1';
  const emotion = EMOTIONS.find(e => e.name === emotions[0]);
  return emotion?.color || '#6366f1';
};

// Map click handler component
function MapClickHandler({ onMapClick }) {
  const [MapEventsComponent, setMapEventsComponent] = useState(null);

  useEffect(() => {
    import('react-leaflet').then(mod => {
      const Handler = () => {
        mod.useMapEvents({
          click: (e) => {
            onMapClick(e.latlng);
          },
        });
        return null;
      };
      setMapEventsComponent(() => Handler);
    });
  }, [onMapClick]);

  return MapEventsComponent ? <MapEventsComponent /> : null;
}

// Custom marker icon creator
function createCustomIcon(color) {
  if (typeof window === 'undefined') return null;
  const L = require('leaflet');
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="
      background-color: ${color};
      width: 32px;
      height: 32px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

export default function App() {
  // Auth state
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [authModal, setAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ email: '', password: '', name: '' });
  const [authLoading, setAuthLoading] = useState(false);

  // App state
  const [currentView, setCurrentView] = useState('map'); // map, feed, profile, admin
  const [memories, setMemories] = useState([]);
  const [pendingMemories, setPendingMemories] = useState([]);
  const [myMemories, setMyMemories] = useState([]);
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [memoryDetailModal, setMemoryDetailModal] = useState(false);
  const [filterEmotion, setFilterEmotion] = useState(null);
  const [isMapReady, setIsMapReady] = useState(false);

  // Create memory state
  const [createModal, setCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    title: '',
    story: '',
    lat: 0,
    lng: 0,
    address: '',
    emotions: [],
    photos: [],
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [photoCarouselIndex, setPhotoCarouselIndex] = useState(0);

  // Load token from localStorage
  useEffect(() => {
    const savedToken = localStorage.getItem('emm_token');
    if (savedToken) {
      setToken(savedToken);
      fetchCurrentUser(savedToken);
    }
    setIsMapReady(true);
  }, []);

  // Fetch current user
  const fetchCurrentUser = async (authToken) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        localStorage.removeItem('emm_token');
        setToken(null);
      }
    } catch (error) {
      console.error('Error fetching user:', error);
    }
  };

  // Fetch approved memories
  const fetchMemories = useCallback(async () => {
    try {
      const url = filterEmotion ? `/api/memories?emotion=${filterEmotion}` : '/api/memories';
      const res = await fetch(url);
      const data = await res.json();
      setMemories(data.memories || []);
    } catch (error) {
      console.error('Error fetching memories:', error);
    }
  }, [filterEmotion]);

  // Fetch my memories
  const fetchMyMemories = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/my-memories', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setMyMemories(data.memories || []);
    } catch (error) {
      console.error('Error fetching my memories:', error);
    }
  }, [token]);

  // Fetch pending memories (admin)
  const fetchPendingMemories = useCallback(async () => {
    if (!token || !user?.isAdmin) return;
    try {
      const res = await fetch('/api/admin/pending', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setPendingMemories(data.memories || []);
    } catch (error) {
      console.error('Error fetching pending memories:', error);
    }
  }, [token, user?.isAdmin]);

  useEffect(() => {
    fetchMemories();
  }, [fetchMemories]);

  useEffect(() => {
    if (token) {
      fetchMyMemories();
      if (user?.isAdmin) {
        fetchPendingMemories();
      }
    }
  }, [token, user?.isAdmin, fetchMyMemories, fetchPendingMemories]);

  // Auth handlers
  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      if (authMode === 'login') {
        setToken(data.token);
        setUser(data.user);
        localStorage.setItem('emm_token', data.token);
        toast.success('Welcome back!');
      } else {
        toast.success('Registration successful! Please log in.');
        setAuthMode('login');
        setAuthForm({ ...authForm, password: '' });
        return;
      }

      setAuthModal(false);
      setAuthForm({ email: '', password: '', name: '' });
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('emm_token');
    toast.success('Logged out successfully');
    setCurrentView('map');
  };

  // Map click handler
  const handleMapClick = (latlng) => {
    if (!user) {
      toast.error('Please log in to create a memory');
      setAuthModal(true);
      return;
    }
    setCreateForm({
      title: '',
      story: '',
      lat: latlng.lat,
      lng: latlng.lng,
      address: '',
      emotions: [],
      photos: [],
    });
    setCreateModal(true);
    // Reverse geocode
    fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latlng.lat}&lon=${latlng.lng}`)
      .then(res => res.json())
      .then(data => {
        if (data.display_name) {
          setCreateForm(prev => ({ ...prev, address: data.display_name }));
        }
      })
      .catch(console.error);
  };

  // Photo upload handler
  const handlePhotoUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCreateForm(prev => ({
          ...prev,
          photos: [...prev.photos, event.target.result],
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  // Remove photo
  const removePhoto = (index) => {
    setCreateForm(prev => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  };

  // Toggle emotion
  const toggleEmotion = (emotion) => {
    setCreateForm(prev => ({
      ...prev,
      emotions: prev.emotions.includes(emotion)
        ? prev.emotions.filter(e => e !== emotion)
        : [...prev.emotions, emotion],
    }));
  };

  // Create memory
  const handleCreateMemory = async () => {
    setCreateLoading(true);
    try {
      const res = await fetch('/api/memories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to create memory');
      }

      toast.success('Memory created! It will appear after approval.');
      setCreateModal(false);
      setCreateForm({
        title: '',
        story: '',
        lat: 0,
        lng: 0,
        address: '',
        emotions: [],
        photos: [],
      });
      fetchMyMemories();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setCreateLoading(false);
    }
  };

  // Approve/Reject memory (admin)
  const handleApprove = async (memoryId) => {
    try {
      const res = await fetch(`/api/admin/approve/${memoryId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        toast.success('Memory approved!');
        fetchPendingMemories();
        fetchMemories();
      }
    } catch (error) {
      toast.error('Failed to approve memory');
    }
  };

  const handleReject = async (memoryId) => {
    try {
      const res = await fetch(`/api/admin/reject/${memoryId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        toast.success('Memory rejected');
        fetchPendingMemories();
      }
    } catch (error) {
      toast.error('Failed to reject memory');
    }
  };

  // Report memory
  const handleReport = async (memoryId) => {
    try {
      const res = await fetch(`/api/report/${memoryId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        toast.success('Memory reported. Thank you for keeping our community safe.');
        setMemoryDetailModal(false);
      }
    } catch (error) {
      toast.error('Failed to report memory');
    }
  };

  // Delete memory
  const handleDelete = async (memoryId) => {
    try {
      const res = await fetch(`/api/memories/${memoryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        toast.success('Memory deleted');
        fetchMyMemories();
        fetchMemories();
      }
    } catch (error) {
      toast.error('Failed to delete memory');
    }
  };

  // Validation for create form
  const isCreateFormValid = () => {
    return (
      createForm.title.length >= 10 &&
      createForm.story.length >= 120 &&
      createForm.emotions.length > 0 &&
      createForm.photos.length > 0
    );
  };

  // Memory card component
  const MemoryCard = ({ memory, showStatus = false, showDelete = false }) => (
    <Card
      className="cursor-pointer hover:shadow-lg transition-shadow overflow-hidden"
      onClick={() => {
        setSelectedMemory(memory);
        setPhotoCarouselIndex(0);
        setMemoryDetailModal(true);
      }}
    >
      <div className="relative h-48">
        {memory.photos?.[0] && (
          <img
            src={memory.photos[0]}
            alt={memory.title}
            className="w-full h-full object-cover"
          />
        )}
        <div className="absolute top-2 left-2 flex gap-1 flex-wrap">
          {memory.emotions?.map((emotion) => {
            const config = EMOTIONS.find(e => e.name === emotion);
            return config ? (
              <Badge
                key={emotion}
                style={{ backgroundColor: config.color }}
                className="text-white text-xs"
              >
                {config.label}
              </Badge>
            ) : null;
          })}
        </div>
        {showStatus && (
          <Badge
            className={`absolute top-2 right-2 ${
              memory.status === 'PENDING' ? 'bg-yellow-500' :
              memory.status === 'APPROVED' ? 'bg-green-500' : 'bg-red-500'
            }`}
          >
            {memory.status}
          </Badge>
        )}
      </div>
      <CardContent className="p-4">
        <h3 className="font-semibold text-lg truncate">{memory.title}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
          {memory.story}
        </p>
        <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          {memory.address || `${memory.lat.toFixed(4)}, ${memory.lng.toFixed(4)}`}
        </p>
        {showDelete && (
          <Button
            variant="destructive"
            size="sm"
            className="mt-2"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(memory.id);
            }}
          >
            <Trash2 className="w-4 h-4 mr-1" /> Delete
          </Button>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      {/* Header */}
      <header className="h-16 bg-white border-b flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-pink-500 via-purple-500 to-indigo-500 flex items-center justify-center">
            <Heart className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 text-transparent bg-clip-text">
            Emotional Memory Map
          </h1>
        </div>

        <nav className="flex items-center gap-2">
          <Button
            variant={currentView === 'map' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setCurrentView('map')}
          >
            <Globe className="w-4 h-4 mr-1" /> Map
          </Button>
          <Button
            variant={currentView === 'feed' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setCurrentView('feed')}
          >
            <BookOpen className="w-4 h-4 mr-1" /> Feed
          </Button>
          {user && (
            <Button
              variant={currentView === 'profile' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setCurrentView('profile')}
            >
              <User className="w-4 h-4 mr-1" /> Profile
            </Button>
          )}
          {user?.isAdmin && (
            <Button
              variant={currentView === 'admin' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => {
                setCurrentView('admin');
                fetchPendingMemories();
              }}
            >
              <Settings className="w-4 h-4 mr-1" /> Admin
              {pendingMemories.length > 0 && (
                <Badge className="ml-1 bg-red-500">{pendingMemories.length}</Badge>
              )}
            </Button>
          )}

          {user ? (
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-1" /> Logout
            </Button>
          ) : (
            <Button size="sm" onClick={() => setAuthModal(true)}>
              <LogIn className="w-4 h-4 mr-1" /> Login
            </Button>
          )}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative overflow-hidden">
        {/* Map View */}
        {currentView === 'map' && isMapReady && (
          <div className="absolute inset-0">
            <MapContainer
              center={[20, 0]}
              zoom={2}
              className="h-full w-full"
              scrollWheelZoom={true}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapClickHandler onMapClick={handleMapClick} />
              {memories.map((memory) => (
                <Marker
                  key={memory.id}
                  position={[memory.lat, memory.lng]}
                  icon={createCustomIcon(getEmotionColor(memory.emotions))}
                  eventHandlers={{
                    click: () => {
                      setSelectedMemory(memory);
                      setPhotoCarouselIndex(0);
                      setMemoryDetailModal(true);
                    },
                  }}
                />
              ))}
            </MapContainer>

            {/* Floating action button */}
            {user && (
              <Button
                className="absolute bottom-6 right-6 rounded-full w-14 h-14 shadow-lg"
                onClick={() => {
                  toast.info('Click anywhere on the map to create a memory');
                }}
              >
                <Plus className="w-6 h-6" />
              </Button>
            )}

            {/* Instructions overlay */}
            {!user && (
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur px-6 py-3 rounded-full shadow-lg">
                <p className="text-sm text-muted-foreground">
                  <LogIn className="w-4 h-4 inline mr-2" />
                  Log in to pin your emotional memories to the map
                </p>
              </div>
            )}
          </div>
        )}

        {/* Feed View */}
        {currentView === 'feed' && (
          <div className="h-full overflow-auto p-6">
            <div className="max-w-6xl mx-auto">
              <h2 className="text-2xl font-bold mb-4">Explore Memories</h2>

              {/* Emotion filters */}
              <div className="flex gap-2 flex-wrap mb-6">
                <Badge
                  className={`cursor-pointer ${!filterEmotion ? 'bg-primary' : 'bg-muted text-muted-foreground'}`}
                  onClick={() => setFilterEmotion(null)}
                >
                  All
                </Badge>
                {EMOTIONS.map((emotion) => (
                  <Badge
                    key={emotion.name}
                    className="cursor-pointer"
                    style={{
                      backgroundColor: filterEmotion === emotion.name ? emotion.color : 'hsl(var(--muted))',
                      color: filterEmotion === emotion.name ? 'white' : 'hsl(var(--muted-foreground))',
                    }}
                    onClick={() => setFilterEmotion(emotion.name)}
                  >
                    {emotion.label}
                  </Badge>
                ))}
              </div>

              {/* Memory grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {memories.map((memory) => (
                  <MemoryCard key={memory.id} memory={memory} />
                ))}
              </div>

              {memories.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <Heart className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No memories yet. Be the first to share!</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Profile View */}
        {currentView === 'profile' && user && (
          <div className="h-full overflow-auto p-6">
            <div className="max-w-4xl mx-auto">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-pink-500 via-purple-500 to-indigo-500 flex items-center justify-center">
                  <User className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">{user.name}</h2>
                  <p className="text-muted-foreground">{user.email}</p>
                </div>
              </div>

              <h3 className="text-xl font-semibold mb-4">My Memories</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {myMemories.map((memory) => (
                  <MemoryCard key={memory.id} memory={memory} showStatus showDelete />
                ))}
              </div>

              {myMemories.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <MapPin className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>You haven't created any memories yet.</p>
                  <Button
                    className="mt-4"
                    onClick={() => setCurrentView('map')}
                  >
                    Go to Map
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Admin View */}
        {currentView === 'admin' && user?.isAdmin && (
          <div className="h-full overflow-auto p-6">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-2xl font-bold mb-6">Admin Panel - Pending Memories</h2>

              <div className="space-y-4">
                {pendingMemories.map((memory) => (
                  <Card key={memory.id} className="p-4">
                    <div className="flex gap-4">
                      {memory.photos?.[0] && (
                        <img
                          src={memory.photos[0]}
                          alt={memory.title}
                          className="w-24 h-24 object-cover rounded"
                        />
                      )}
                      <div className="flex-1">
                        <h3 className="font-semibold">{memory.title}</h3>
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {memory.story.slice(0, 100)}...
                        </p>
                        <div className="flex gap-1 mt-2">
                          {memory.emotions?.map((emotion) => {
                            const config = EMOTIONS.find(e => e.name === emotion);
                            return (
                              <Badge key={emotion} style={{ backgroundColor: config?.color }}>
                                {config?.label}
                              </Badge>
                            );
                          })}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          By {memory.authorName} ({memory.authorEmail})
                        </p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Button
                          size="sm"
                          className="bg-green-500 hover:bg-green-600"
                          onClick={() => handleApprove(memory.id)}
                        >
                          <Check className="w-4 h-4 mr-1" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleReject(memory.id)}
                        >
                          <X className="w-4 h-4 mr-1" /> Reject
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              {pendingMemories.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <Check className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No pending memories to review</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Auth Modal */}
      <Dialog open={authModal} onOpenChange={setAuthModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
            </DialogTitle>
            <DialogDescription>
              {authMode === 'login'
                ? 'Log in to share your emotional memories'
                : 'Sign up to start pinning memories to the map'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAuth} className="space-y-4">
            {authMode === 'register' && (
              <Input
                placeholder="Your name"
                value={authForm.name}
                onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
              />
            )}
            <Input
              type="email"
              placeholder="Email"
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              required
            />
            <Input
              type="password"
              placeholder="Password"
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              required
            />
            <Button type="submit" className="w-full" disabled={authLoading}>
              {authLoading ? 'Loading...' : authMode === 'login' ? 'Log In' : 'Sign Up'}
            </Button>
          </form>

          <div className="text-center text-sm">
            {authMode === 'login' ? (
              <p>
                Don't have an account?{' '}
                <button
                  className="text-primary hover:underline"
                  onClick={() => setAuthMode('register')}
                >
                  Sign up
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button
                  className="text-primary hover:underline"
                  onClick={() => setAuthMode('login')}
                >
                  Log in
                </button>
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Memory Modal */}
      <Dialog open={createModal} onOpenChange={setCreateModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create a Memory</DialogTitle>
            <DialogDescription>
              Share your emotional experience at this location
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Location */}
            <div className="bg-muted p-3 rounded-lg">
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                {createForm.address || `${createForm.lat.toFixed(6)}, ${createForm.lng.toFixed(6)}`}
              </p>
            </div>

            {/* Title */}
            <div>
              <label className="text-sm font-medium">Title</label>
              <Input
                placeholder="Give your memory a title (min 10 chars)"
                value={createForm.title}
                onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                className={createForm.title.length > 0 && createForm.title.length < 10 ? 'border-red-500' : ''}
              />
              <p className="text-xs text-muted-foreground mt-1">
                {createForm.title.length}/10 characters minimum
              </p>
            </div>

            {/* Story */}
            <div>
              <label className="text-sm font-medium">Your Story</label>
              <Textarea
                placeholder="Share your emotional experience... (min 120 chars)"
                value={createForm.story}
                onChange={(e) => setCreateForm({ ...createForm, story: e.target.value })}
                rows={5}
                className={createForm.story.length > 0 && createForm.story.length < 120 ? 'border-red-500' : ''}
              />
              <p className={`text-xs mt-1 ${createForm.story.length < 120 ? 'text-red-500' : 'text-green-500'}`}>
                {createForm.story.length}/120 characters minimum
              </p>
            </div>

            {/* Emotions */}
            <div>
              <label className="text-sm font-medium">Emotions (select at least 1)</label>
              <div className="flex flex-wrap gap-2 mt-2">
                {EMOTIONS.map((emotion) => {
                  const Icon = emotion.icon;
                  const isSelected = createForm.emotions.includes(emotion.name);
                  return (
                    <button
                      key={emotion.name}
                      type="button"
                      onClick={() => toggleEmotion(emotion.name)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 transition-all ${
                        isSelected
                          ? 'text-white border-transparent'
                          : 'bg-white border-gray-200 hover:border-gray-300'
                      }`}
                      style={{
                        backgroundColor: isSelected ? emotion.color : undefined,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                      {emotion.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Photos */}
            <div>
              <label className="text-sm font-medium">Photos (at least 1 required)</label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {createForm.photos.map((photo, index) => (
                  <div key={index} className="relative aspect-square">
                    <img
                      src={photo}
                      alt={`Photo ${index + 1}`}
                      className="w-full h-full object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <label className="aspect-square border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors">
                  <Upload className="w-8 h-8 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground mt-1">Add Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </label>
              </div>
            </div>

            {/* Submit */}
            <Button
              onClick={handleCreateMemory}
              disabled={!isCreateFormValid() || createLoading}
              className="w-full"
            >
              {createLoading ? 'Creating...' : 'Save Memory'}
            </Button>

            {!isCreateFormValid() && (
              <p className="text-xs text-muted-foreground text-center">
                Please complete all required fields:
                {createForm.title.length < 10 && ' Title (min 10 chars),'}
                {createForm.story.length < 120 && ' Story (min 120 chars),'}
                {createForm.emotions.length === 0 && ' Select emotions,'}
                {createForm.photos.length === 0 && ' Add photos'}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Memory Detail Modal */}
      <Dialog open={memoryDetailModal} onOpenChange={setMemoryDetailModal}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selectedMemory && (
            <>
              {/* Photo Carousel */}
              {selectedMemory.photos && selectedMemory.photos.length > 0 && (
                <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                  <img
                    src={selectedMemory.photos[photoCarouselIndex]}
                    alt={selectedMemory.title}
                    className="w-full h-full object-contain"
                  />
                  {selectedMemory.photos.length > 1 && (
                    <>
                      <button
                        onClick={() => setPhotoCarouselIndex((prev) =>
                          prev === 0 ? selectedMemory.photos.length - 1 : prev - 1
                        )}
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-black/70"
                      >
                        <ChevronLeft className="w-6 h-6" />
                      </button>
                      <button
                        onClick={() => setPhotoCarouselIndex((prev) =>
                          prev === selectedMemory.photos.length - 1 ? 0 : prev + 1
                        )}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-black/70"
                      >
                        <ChevronRight className="w-6 h-6" />
                      </button>
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                        {selectedMemory.photos.map((_, index) => (
                          <button
                            key={index}
                            onClick={() => setPhotoCarouselIndex(index)}
                            className={`w-2 h-2 rounded-full ${
                              index === photoCarouselIndex ? 'bg-white' : 'bg-white/50'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Content */}
              <div className="mt-4">
                <div className="flex gap-2 flex-wrap mb-2">
                  {selectedMemory.emotions?.map((emotion) => {
                    const config = EMOTIONS.find(e => e.name === emotion);
                    return config ? (
                      <Badge
                        key={emotion}
                        style={{ backgroundColor: config.color }}
                        className="text-white"
                      >
                        {config.label}
                      </Badge>
                    ) : null;
                  })}
                </div>

                <h2 className="text-2xl font-bold">{selectedMemory.title}</h2>

                <p className="text-muted-foreground mt-4 whitespace-pre-wrap">
                  {selectedMemory.story}
                </p>

                <div className="mt-6 pt-4 border-t space-y-2">
                  <p className="text-sm text-muted-foreground flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    {selectedMemory.address || `${selectedMemory.lat.toFixed(6)}, ${selectedMemory.lng.toFixed(6)}`}
                  </p>
                  <p className="text-sm text-muted-foreground flex items-center gap-2">
                    <User className="w-4 h-4" />
                    {selectedMemory.authorName}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(selectedMemory.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </p>
                </div>

                <div className="mt-4 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleReport(selectedMemory.id)}
                  >
                    <Flag className="w-4 h-4 mr-1" /> Report
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
