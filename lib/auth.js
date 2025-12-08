import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getCollection } from './db';
import { v4 as uuidv4 } from 'uuid';

const JWT_SECRET = process.env.JWT_SECRET || 'emotional-memory-map-secret-key-2024';

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hashedPassword) {
  return bcrypt.compare(password, hashedPassword);
}

export function generateToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

export async function getUserFromToken(token) {
  const decoded = verifyToken(token);
  if (!decoded) return null;
  
  const users = await getCollection('users');
  const user = await users.findOne({ id: decoded.userId });
  return user;
}

export async function createUser(email, password, name) {
  const users = await getCollection('users');
  
  const existingUser = await users.findOne({ email });
  if (existingUser) {
    throw new Error('User already exists');
  }
  
  const hashedPassword = await hashPassword(password);
  const user = {
    id: uuidv4(),
    email,
    password: hashedPassword,
    name: name || email.split('@')[0],
    isAdmin: false,
    createdAt: new Date()
  };
  
  await users.insertOne(user);
  return { id: user.id, email: user.email, name: user.name, isAdmin: user.isAdmin };
}

export async function loginUser(email, password) {
  const users = await getCollection('users');
  const user = await users.findOne({ email });
  
  if (!user) {
    throw new Error('Invalid credentials');
  }
  
  const isValid = await verifyPassword(password, user.password);
  if (!isValid) {
    throw new Error('Invalid credentials');
  }
  
  const token = generateToken(user.id);
  return { 
    token, 
    user: { id: user.id, email: user.email, name: user.name, isAdmin: user.isAdmin } 
  };
}
