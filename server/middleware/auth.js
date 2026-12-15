import { verifyAccessToken } from '../utils/jwt.js';
import { User, Agent } from '../models/index.js';

export const requireAuth = async (req, res, next) => {
  let token = req.cookies?.accessToken;

  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ message: 'Authentication required. Please sign in.' });
  }

  const decoded = verifyAccessToken(token);
  if (!decoded) {
    return res.status(401).json({ message: 'Session expired or token invalid. Please re-authenticate.' });
  }

  if (decoded.type === 'agent') {
    req.agent = decoded;
    req.user = {
      id: decoded.agentId,
      _id: decoded.id,
      role: decoded.role,
      name: decoded.name,
      type: 'agent'
    };
    return next();
  }

  try {
    const dbUser = await User.findById(decoded.id);
    if (dbUser) {
      req.user = {
        id: dbUser._id,
        _id: dbUser._id,
        role: dbUser.role || 'analyst',
        email: dbUser.email,
        name: dbUser.name,
        type: 'human'
      };
    } else {
      req.user = decoded;
      if (!req.user.role) req.user.role = 'analyst';
    }
  } catch (err) {
    req.user = decoded;
    if (!req.user.role) req.user.role = 'analyst';
  }

  next();
};

export const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  if (!allowedRoles.includes(req.user.role)) {
    if (req.user.role === 'analyst') {
      return res.status(403).json({
        message: '403 Forbidden: Analyst role has read-only permissions.'
      });
    }
    if (req.user.role === 'agent_viewer') {
      return res.status(403).json({
        message: '403 Forbidden: agent_viewer role has read-only permissions.'
      });
    }
    return res.status(403).json({
      message: `403 Forbidden: Requires one of [${allowedRoles.join(', ')}] role(s).`
    });
  }

  next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Administrator privileges required.' });
  }

  next();
};

export const requireInventoryRead = requireRole('admin', 'manager', 'analyst', 'agent_operator', 'agent_viewer');
export const requireInventoryWrite = requireRole('admin', 'manager', 'agent_operator');

const resolveAgentFromRequest = async (req) => {
  const apiKey = req.headers['x-agent-api-key'];
  if (apiKey) {
    const agent = await Agent.findOne({ apiKey, active: true });
    if (agent) {
      return {
        id: agent._id,
        agentId: agent.agentId,
        name: agent.name,
        role: agent.role,
        permissions: agent.permissions || [],
        authMethod: 'api_key'
      };
    }
    if (process.env.AGENT_API_KEY && apiKey === process.env.AGENT_API_KEY) {
      return {
        id: 'env-agent-operator',
        agentId: 'agent-inventory-bot',
        name: 'Inventory Operator Bot',
        role: 'agent_operator',
        permissions: ['read', 'write', 'prompt_execute'],
        authMethod: 'env_api_key'
      };
    }
    return { invalidKey: true };
  }

  let token = null;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }
  if (token) {
    const decoded = verifyAccessToken(token);
    if (decoded && (decoded.type === 'agent' || ['agent_operator', 'agent_viewer'].includes(decoded.role))) {
      return {
        id: decoded.id,
        agentId: decoded.agentId,
        name: decoded.name,
        role: decoded.role,
        permissions: decoded.permissions || [],
        authMethod: 'jwt'
      };
    }
  }
  return null;
};

export const requireAgentAuth = async (req, res, next) => {
  try {
    const resolved = await resolveAgentFromRequest(req);
    if (!resolved) {
      return res.status(401).json({
        message: 'Agent authentication required. Provide x-agent-api-key header or Bearer agent JWT.'
      });
    }
    if (resolved.invalidKey) {
      return res.status(401).json({
        message: 'Invalid x-agent-api-key.'
      });
    }
    req.agent = resolved;
    req.user = { ...resolved, type: 'agent' };
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAgentOperator = (req, res, next) => {
  if (!req.agent) {
    return res.status(401).json({ message: 'Agent authentication required.' });
  }
  if (req.agent.role !== 'agent_operator') {
    return res.status(403).json({
      message: '403 Forbidden: agent_viewer role has read-only permissions. agent_operator required.'
    });
  }
  next();
};

export const requireHumanOrAgentAuth = async (req, res, next) => {
  // Check agent credentials first if x-agent-api-key header is present
  if (req.headers['x-agent-api-key']) {
    return requireAgentAuth(req, res, next);
  }
  return requireAuth(req, res, next);
};

export const optionalAuth = (req, res, next) => {
  let token = req.cookies?.accessToken;

  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (token) {
    const decoded = verifyAccessToken(token);
    if (decoded) {
      req.user = decoded;
    }
  }
  next();
};
