import { NextResponse } from 'next/server';
import { getCollection } from '@/lib/db';
import { createUser, loginUser, getUserFromToken } from '@/lib/auth';
import { v4 as uuidv4 } from 'uuid';

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// Helper to get user from request
async function getUser(request) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.split(' ')[1];
  return getUserFromToken(token);
}

// Emotions list
const EMOTIONS = ['love', 'loss', 'growth', 'joy', 'gratitude', 'healing'];

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

export async function GET(request, { params }) {
  const path = params?.path?.join('/') || '';
  
  try {
    // Health check
    if (path === '' || path === 'health') {
      return NextResponse.json({ status: 'ok', message: 'Emotional Memory Map API' }, { headers: corsHeaders });
    }
    
    // Get emotions list
    if (path === 'emotions') {
      return NextResponse.json({ emotions: EMOTIONS }, { headers: corsHeaders });
    }
    
    // Get current user
    if (path === 'auth/me') {
      const user = await getUser(request);
      if (!user) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401, headers: corsHeaders });
      }
      return NextResponse.json({ user: { id: user.id, email: user.email, name: user.name, isAdmin: user.isAdmin } }, { headers: corsHeaders });
    }
    
    // Get all approved memories (for map)
    if (path === 'memories') {
      const { searchParams } = new URL(request.url);
      const emotion = searchParams.get('emotion');
      const status = searchParams.get('status') || 'APPROVED';
      
      const memories = await getCollection('memories');
      const query = { status };
      if (emotion) {
        query.emotions = emotion;
      }
      
      const result = await memories.find(query).sort({ createdAt: -1 }).toArray();
      return NextResponse.json({ memories: result }, { headers: corsHeaders });
    }
    
    // Get single memory
    if (path.startsWith('memories/')) {
      const memoryId = path.split('/')[1];
      const memories = await getCollection('memories');
      const memory = await memories.findOne({ id: memoryId });
      
      if (!memory) {
        return NextResponse.json({ error: 'Memory not found' }, { status: 404, headers: corsHeaders });
      }
      
      return NextResponse.json({ memory }, { headers: corsHeaders });
    }
    
    // Get user's own memories
    if (path === 'my-memories') {
      const user = await getUser(request);
      if (!user) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401, headers: corsHeaders });
      }
      
      const memories = await getCollection('memories');
      const result = await memories.find({ authorId: user.id }).sort({ createdAt: -1 }).toArray();
      return NextResponse.json({ memories: result }, { headers: corsHeaders });
    }
    
    // Admin: Get pending memories
    if (path === 'admin/pending') {
      const user = await getUser(request);
      if (!user || !user.isAdmin) {
        return NextResponse.json({ error: 'Not authorized' }, { status: 403, headers: corsHeaders });
      }
      
      const memories = await getCollection('memories');
      const result = await memories.find({ status: 'PENDING' }).sort({ createdAt: -1 }).toArray();
      return NextResponse.json({ memories: result }, { headers: corsHeaders });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders });
  } catch (error) {
    console.error('GET Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
  }
}

export async function POST(request, { params }) {
  const path = params?.path?.join('/') || '';
  
  try {
    let body = {};
    try {
      body = await request.json();
    } catch (e) {
      // Some endpoints don't require a body
    }
    
    // Register
    if (path === 'auth/register') {
      const { email, password, name } = body;
      if (!email || !password) {
        return NextResponse.json({ error: 'Email and password required' }, { status: 400, headers: corsHeaders });
      }
      
      const user = await createUser(email, password, name);
      return NextResponse.json({ user, message: 'Registration successful' }, { headers: corsHeaders });
    }
    
    // Login
    if (path === 'auth/login') {
      const { email, password } = body;
      if (!email || !password) {
        return NextResponse.json({ error: 'Email and password required' }, { status: 400, headers: corsHeaders });
      }
      
      const result = await loginUser(email, password);
      return NextResponse.json(result, { headers: corsHeaders });
    }
    
    // Create memory
    if (path === 'memories') {
      const user = await getUser(request);
      if (!user) {
        return NextResponse.json({ error: 'Must be logged in to create a memory' }, { status: 401, headers: corsHeaders });
      }
      
      const { title, story, lat, lng, address, emotions, photos } = body;
      
      // Validation
      if (!title || title.length < 10) {
        return NextResponse.json({ error: 'Title must be at least 10 characters' }, { status: 400, headers: corsHeaders });
      }
      if (!story || story.length < 120) {
        return NextResponse.json({ error: 'Story must be at least 120 characters' }, { status: 400, headers: corsHeaders });
      }
      if (lat === undefined || lng === undefined) {
        return NextResponse.json({ error: 'Location is required' }, { status: 400, headers: corsHeaders });
      }
      if (!emotions || emotions.length === 0) {
        return NextResponse.json({ error: 'At least one emotion must be selected' }, { status: 400, headers: corsHeaders });
      }
      if (!photos || photos.length === 0) {
        return NextResponse.json({ error: 'At least one photo is required' }, { status: 400, headers: corsHeaders });
      }
      
      const memory = {
        id: uuidv4(),
        title,
        story,
        lat,
        lng,
        address: address || '',
        emotions,
        photos,
        authorId: user.id,
        authorName: user.name,
        authorEmail: user.email,
        status: 'PENDING',
        reported: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      const memories = await getCollection('memories');
      await memories.insertOne(memory);
      
      return NextResponse.json({ memory, message: 'Memory created and pending approval' }, { headers: corsHeaders });
    }
    
    // Report memory
    if (path.startsWith('report/')) {
      const memoryId = path.split('/')[1];
      const memories = await getCollection('memories');
      
      await memories.updateOne(
        { id: memoryId },
        { $set: { reported: true, updatedAt: new Date() } }
      );
      
      return NextResponse.json({ message: 'Memory reported' }, { headers: corsHeaders });
    }
    
    // Admin: Approve memory
    if (path.startsWith('admin/approve/')) {
      const user = await getUser(request);
      if (!user || !user.isAdmin) {
        return NextResponse.json({ error: 'Not authorized' }, { status: 403, headers: corsHeaders });
      }
      
      const memoryId = path.split('/')[2];
      const memories = await getCollection('memories');
      
      await memories.updateOne(
        { id: memoryId },
        { $set: { status: 'APPROVED', updatedAt: new Date() } }
      );
      
      return NextResponse.json({ message: 'Memory approved' }, { headers: corsHeaders });
    }
    
    // Admin: Reject memory
    if (path.startsWith('admin/reject/')) {
      const user = await getUser(request);
      if (!user || !user.isAdmin) {
        return NextResponse.json({ error: 'Not authorized' }, { status: 403, headers: corsHeaders });
      }
      
      const memoryId = path.split('/')[2];
      const memories = await getCollection('memories');
      
      await memories.updateOne(
        { id: memoryId },
        { $set: { status: 'REJECTED', updatedAt: new Date() } }
      );
      
      return NextResponse.json({ message: 'Memory rejected' }, { headers: corsHeaders });
    }
    
    // Make user admin (for setup)
    if (path === 'admin/make-admin') {
      const { email, secretKey } = body;
      if (secretKey !== 'memory-map-admin-2024') {
        return NextResponse.json({ error: 'Invalid secret key' }, { status: 403, headers: corsHeaders });
      }
      
      const users = await getCollection('users');
      await users.updateOne({ email }, { $set: { isAdmin: true } });
      
      return NextResponse.json({ message: 'User is now admin' }, { headers: corsHeaders });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders });
  } catch (error) {
    console.error('POST Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(request, { params }) {
  const path = params?.path?.join('/') || '';
  
  try {
    const user = await getUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401, headers: corsHeaders });
    }
    
    // Delete own memory
    if (path.startsWith('memories/')) {
      const memoryId = path.split('/')[1];
      const memories = await getCollection('memories');
      
      const memory = await memories.findOne({ id: memoryId });
      if (!memory) {
        return NextResponse.json({ error: 'Memory not found' }, { status: 404, headers: corsHeaders });
      }
      
      if (memory.authorId !== user.id && !user.isAdmin) {
        return NextResponse.json({ error: 'Not authorized' }, { status: 403, headers: corsHeaders });
      }
      
      await memories.deleteOne({ id: memoryId });
      return NextResponse.json({ message: 'Memory deleted' }, { headers: corsHeaders });
    }
    
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: corsHeaders });
  } catch (error) {
    console.error('DELETE Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
  }
}
