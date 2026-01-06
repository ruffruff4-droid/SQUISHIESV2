const express = require('express');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const cors = require('cors');
const multer = require('multer');
const sharp = require('sharp');
const session = require('express-session');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;

const app = express();
const PORT = process.env.PORT || 3000;

// Admin password
const ADMIN_PASSWORD = 'squishy123';

// Middleware
app.use(cors({
  origin: true,
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session middleware for authentication
app.use(session({
  secret: 'squishy-admin-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true if using HTTPS
}));

// Serve static files from opt1 for root requests (CSS, JS, HTML, etc.)
app.use((req, res, next) => {
  // Check if this is a static file request (not an API or opt route)
  if (!req.path.startsWith('/api') && !req.path.startsWith('/opt') && !req.path.startsWith('/static') && req.path !== '/') {
    const opt1Path = path.join(__dirname, '..', 'frontend', 'opt1', req.path);
    if (fs.existsSync(opt1Path)) {
      console.log(`Serving root request ${req.path} from opt1`);
      return res.sendFile(opt1Path);
    }
  }
  next();
});

// Serve static files from frontend directory (for backward compatibility)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Serve static images from backend/static directory
app.use('/static', express.static(path.join(__dirname, 'static')));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const fullsizeDir = path.join(__dirname, 'data', 'images', 'fullsize');
    if (!fs.existsSync(fullsizeDir)) {
      fs.mkdirSync(fullsizeDir, { recursive: true });
    }
    cb(null, fullsizeDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `images-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB limit
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

// Authentication middleware
function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) {
    return next();
  }
  res.status(401).json({ success: false, error: 'Authentication required' });
}

// Helper function to read CSV file and return promise
function readCSV(filePath) {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results))
      .on('error', (error) => reject(error));
  });
}

// Helper function to parse product data and convert types
function parseProduct(row) {
  return {
    id: parseInt(row.ID) || null,
    name: row.NAME || '',
    description: row.DESCRIPTION || '',
    price: parseFloat(row.PRICE?.replace(/\s+/g, '')) || 0,
    color: row.COLOR || '',
    size: row.SIZE || '',
    type: row.TYPE || '',
    squishiness: parseInt(row.SQUISHINESS) || 0,
    status: row.STATUS || '',
    image: row.IMAGE || '',
    thumbnail: row.THUMBNAIL || '',
    legacyId: row.LEGACY_ID || '',
    reservedBy: row.RESERVED_BY || null,
    reservedAt: row.RESERVED_AT || null,
    createdAt: row.CREATE_AT || null,
    updatedAt: row.UPDATED_AT || null
  };
}

// Helper function to convert product object to CSV row
function productToCSVRow(product) {
  return {
    ID: product.id || '',
    NAME: product.name || '',
    DESCRIPTION: product.description || '',
    PRICE: product.price ? ` ${product.price.toFixed(2)} ` : '',
    COLOR: product.color || '',
    SIZE: product.size || '',
    TYPE: product.type || '',
    SQUISHINESS: product.squishiness || 0,
    STATUS: product.status || '',
    IMAGE: product.image || '',
    THUMBNAIL: product.thumbnail || '',
    LEGACY_ID: product.legacyId || '',
    RESERVED_BY: product.reservedBy || '',
    RESERVED_AT: product.reservedAt || '',
    CREATE_AT: product.createdAt || '',
    UPDATED_AT: product.updatedAt || ''
  };
}

// Helper function to write products to CSV
async function writeProductsToCSV(products) {
  const csvPath = path.join(__dirname, 'data', 'products.csv');
  const csvWriter = createCsvWriter({
    path: csvPath,
    header: [
      { id: 'ID', title: 'ID' },
      { id: 'NAME', title: 'NAME' },
      { id: 'DESCRIPTION', title: 'DESCRIPTION' },
      { id: 'PRICE', title: 'PRICE' },
      { id: 'COLOR', title: 'COLOR' },
      { id: 'SIZE', title: 'SIZE' },
      { id: 'TYPE', title: 'TYPE' },
      { id: 'SQUISHINESS', title: 'SQUISHINESS' },
      { id: 'STATUS', title: 'STATUS' },
      { id: 'IMAGE', title: 'IMAGE' },
      { id: 'THUMBNAIL', title: 'THUMBNAIL' },
      { id: 'LEGACY_ID', title: 'LEGACY_ID' },
      { id: 'RESERVED_BY', title: 'RESERVED_BY' },
      { id: 'RESERVED_AT', title: 'RESERVED_AT' },
      { id: 'CREATE_AT', title: 'CREATE_AT' },
      { id: 'UPDATED_AT', title: 'UPDATED_AT' }
    ]
  });
  
  const csvRows = products.map(productToCSVRow);
  await csvWriter.writeRecords(csvRows);
}

// Helper function to create thumbnail from fullsize image
async function createThumbnail(fullsizePath, thumbnailPath) {
  const thumbDir = path.dirname(thumbnailPath);
  if (!fs.existsSync(thumbDir)) {
    fs.mkdirSync(thumbDir, { recursive: true });
  }
  
  await sharp(fullsizePath)
    .resize(300, 300, {
      fit: 'inside',
      withoutEnlargement: true
    })
    .toFile(thumbnailPath);
}

// Products endpoint with filtering
app.get('/api/products', async (req, res) => {
  try {
    const productsPath = path.join(__dirname, 'data', 'products.csv');
    const products = await readCSV(productsPath);
    
    // Parse products
    let parsedProducts = products.map(parseProduct);
    
    // Apply filters from query parameters
    const { 
      color, 
      size, 
      type, 
      status, 
      minPrice, 
      maxPrice, 
      minSquishiness, 
      maxSquishiness,
      search 
    } = req.query;
    
    if (color) {
      parsedProducts = parsedProducts.filter(p => 
        p.color.toLowerCase() === color.toLowerCase()
      );
    }
    
    if (size) {
      parsedProducts = parsedProducts.filter(p => 
        p.size.toLowerCase() === size.toLowerCase()
      );
    }
    
    if (type) {
      parsedProducts = parsedProducts.filter(p => 
        p.type.toLowerCase() === type.toLowerCase()
      );
    }
    
    if (status) {
      parsedProducts = parsedProducts.filter(p => 
        p.status.toLowerCase() === status.toLowerCase()
      );
    }
    
    if (minPrice) {
      const min = parseFloat(minPrice);
      parsedProducts = parsedProducts.filter(p => p.price >= min);
    }
    
    if (maxPrice) {
      const max = parseFloat(maxPrice);
      parsedProducts = parsedProducts.filter(p => p.price <= max);
    }
    
    if (minSquishiness) {
      const min = parseInt(minSquishiness);
      parsedProducts = parsedProducts.filter(p => p.squishiness >= min);
    }
    
    if (maxSquishiness) {
      const max = parseInt(maxSquishiness);
      parsedProducts = parsedProducts.filter(p => p.squishiness <= max);
    }
    
    if (search) {
      const searchLower = search.toLowerCase();
      parsedProducts = parsedProducts.filter(p => 
        p.name.toLowerCase().includes(searchLower) ||
        p.description.toLowerCase().includes(searchLower)
      );
    }
    
    // Add image URLs to products
    parsedProducts = parsedProducts.map(product => ({
      ...product,
      imageUrl: `/api/images/fullsize/${product.image}`,
      thumbnailUrl: `/api/images/thumbnails/${product.thumbnail}`
    }));
    
    res.json({
      success: true,
      count: parsedProducts.length,
      products: parsedProducts
    });
  } catch (error) {
    console.error('Error reading products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to read products data'
    });
  }
});

// Serve fullsize images
app.get('/api/images/fullsize/:filename', (req, res) => {
  const filename = req.params.filename;
  const imagePath = path.join(__dirname, 'data', 'images', 'fullsize', filename);
  
  // Check if file exists
  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({ error: 'Image not found' });
  }
  
  res.sendFile(imagePath);
});

// Serve thumbnail images
app.get('/api/images/thumbnails/:filename', (req, res) => {
  const filename = req.params.filename;
  const imagePath = path.join(__dirname, 'data', 'images', 'thumbnails', filename);
  
  // Check if file exists
  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({ error: 'Image not found' });
  }
  
  res.sendFile(imagePath);
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Helper function to get client IP address
function getClientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')[0] || 
         req.headers['x-real-ip'] || 
         req.connection?.remoteAddress || 
         req.socket?.remoteAddress ||
         (req.connection?.socket ? req.connection.socket.remoteAddress : null) ||
         'unknown';
}

// Helper function to get MAC address (note: MAC address is not available via HTTP, we'll use a workaround)
function getClientMac(req) {
  // MAC address cannot be obtained via HTTP from browser
  // We'll generate a unique identifier based on IP and user agent
  const ip = getClientIp(req);
  const userAgent = req.headers['user-agent'] || '';
  // Create a hash-like identifier (not a real MAC, but a unique identifier)
  return Buffer.from(`${ip}-${userAgent}`).toString('base64').substring(0, 16);
}

// Helper function to read messages from JSON file
function readMessages() {
  const messagesPath = path.join(__dirname, 'data', 'messages.json');
  try {
    if (fs.existsSync(messagesPath)) {
      const data = fs.readFileSync(messagesPath, 'utf8');
      return JSON.parse(data);
    }
    return [];
  } catch (error) {
    console.error('Error reading messages:', error);
    return [];
  }
}

// Helper function to write messages to JSON file
function writeMessages(messages) {
  const messagesPath = path.join(__dirname, 'data', 'messages.json');
  try {
    fs.writeFileSync(messagesPath, JSON.stringify(messages, null, 2));
    return true;
  } catch (error) {
    console.error('Error writing messages:', error);
    return false;
  }
}

// POST /api/messages - Submit a new message
app.post('/api/messages', async (req, res) => {
  try {
    const { name, email, message } = req.body;
    
    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        error: 'Name, email, and message are required'
      });
    }

    // Get client information
    const ipAddress = getClientIp(req);
    const macAddress = getClientMac(req);
    const userAgent = req.headers['user-agent'] || 'unknown';
    const referer = req.headers['referer'] || 'unknown';
    const timestamp = new Date().toISOString();

    // Create message object
    const newMessage = {
      id: Date.now().toString(),
      name: name.trim(),
      email: email.trim(),
      message: message.trim(),
      timestamp,
      ipAddress,
      macAddress,
      userAgent,
      referer,
      read: false,
      createdAt: timestamp
    };

    // Read existing messages
    const messages = readMessages();
    
    // Add new message
    messages.push(newMessage);
    
    // Write back to file
    if (writeMessages(messages)) {
      res.json({
        success: true,
        message: 'Message sent successfully',
        messageId: newMessage.id
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to save message'
      });
    }
  } catch (error) {
    console.error('Error saving message:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to save message: ' + error.message
    });
  }
});

// GET /api/admin/messages - Get all messages (requires auth)
app.get('/api/admin/messages', (req, res) => {
  if (!req.session.authenticated) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized'
    });
  }

  try {
    const messages = readMessages();
    // Sort by timestamp, newest first
    messages.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    res.json({
      success: true,
      messages
    });
  } catch (error) {
    console.error('Error reading messages:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to read messages: ' + error.message
    });
  }
});

// PUT /api/admin/messages/:id/read - Mark message as read (requires auth)
app.put('/api/admin/messages/:id/read', (req, res) => {
  if (!req.session.authenticated) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized'
    });
  }

  try {
    const { id } = req.params;
    const messages = readMessages();
    const messageIndex = messages.findIndex(m => m.id === id);
    
    if (messageIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Message not found'
      });
    }

    messages[messageIndex].read = true;
    messages[messageIndex].readAt = new Date().toISOString();
    
    if (writeMessages(messages)) {
      res.json({
        success: true,
        message: messages[messageIndex]
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to update message'
      });
    }
  } catch (error) {
    console.error('Error updating message:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update message: ' + error.message
    });
  }
});

// DELETE /api/admin/messages/:id - Delete a message (requires auth)
app.delete('/api/admin/messages/:id', (req, res) => {
  if (!req.session.authenticated) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized'
    });
  }

  try {
    const { id } = req.params;
    const messages = readMessages();
    const filteredMessages = messages.filter(m => m.id !== id);
    
    if (messages.length === filteredMessages.length) {
      return res.status(404).json({
        success: false,
        error: 'Message not found'
      });
    }
    
    if (writeMessages(filteredMessages)) {
      res.json({
        success: true,
        message: 'Message deleted successfully'
      });
    } else {
      res.status(500).json({
        success: false,
        error: 'Failed to delete message'
      });
    }
  } catch (error) {
    console.error('Error deleting message:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete message: ' + error.message
    });
  }
});

// Get reference data from CSV files
app.get('/api/reference-data', async (req, res) => {
  try {
    const dataDir = path.join(__dirname, 'data');
    
    // Read all CSV files
    const [colors, shapes, types, statuses, sizes] = await Promise.all([
      readCSV(path.join(dataDir, 'colors.csv')),
      readCSV(path.join(dataDir, 'shapes.csv')),
      readCSV(path.join(dataDir, 'types.csv')),
      readCSV(path.join(dataDir, 'status.csv')),
      readCSV(path.join(dataDir, 'sizes.csv')).catch(() => []) // sizes.csv might not exist
    ]);
    
    // Extract values (skip header row, get the column values)
    const getValues = (rows, columnName) => {
      // Handle BOM character in CSV files
      const bomColumnName = '\ufeff' + columnName;
      
      const values = rows
        .map(row => {
          // Try both with and without BOM
          return row[bomColumnName] || row[columnName] || '';
        })
        .filter(val => val && val.trim() !== '') // Remove empty values
        .filter(val => {
          // Skip the header row (value matches column name case-insensitively)
          const valLower = val.toLowerCase().trim();
          const colLower = columnName.toLowerCase().trim();
          return valLower !== colLower;
        });
      
      // Remove duplicates (case-insensitive)
      const unique = [];
      const seen = new Set();
      for (const val of values) {
        const valLower = val.toLowerCase().trim();
        if (!seen.has(valLower)) {
          seen.add(valLower);
          unique.push(val.trim());
        }
      }
      return unique;
    };
    
    res.json({
      success: true,
      data: {
        colors: getValues(colors, 'color'),
        shapes: getValues(shapes, 'shape'),
        types: getValues(types, 'type'),
        statuses: getValues(statuses, 'status'),
        sizes: sizes.length > 0 ? getValues(sizes, 'size') : ['Tiny', 'Small', 'Medium', 'Large'] // Fallback if sizes.csv doesn't exist
      }
    });
  } catch (error) {
    console.error('Error reading reference data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to read reference data: ' + error.message
    });
  }
});

// Reserve product endpoint (no auth required)
app.post('/api/products/:id/reserve', async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const { reservedBy } = req.body;
    
    if (!reservedBy || typeof reservedBy !== 'string' || reservedBy.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Reserved by name is required'
      });
    }
    
    const productsPath = path.join(__dirname, 'data', 'products.csv');
    const products = await readCSV(productsPath);
    let parsedProducts = products.map(parseProduct);
    
    // Find the product
    const productIndex = parsedProducts.findIndex(p => p.id === productId);
    if (productIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }
    
    const product = parsedProducts[productIndex];
    
    // Check if product is already reserved
    if (product.status === 'reserved') {
      return res.status(400).json({
        success: false,
        error: 'Product is already reserved'
      });
    }
    
    // Update product reservation
    product.status = 'reserved';
    product.reservedBy = reservedBy.trim();
    product.reservedAt = new Date().toISOString();
    product.updatedAt = new Date().toISOString();
    
    // Update the product in array
    parsedProducts[productIndex] = product;
    
    // Write back to CSV
    await writeProductsToCSV(parsedProducts);
    
    // Add image URLs to product (like GET /api/products does)
    const productWithUrls = {
      ...product,
      imageUrl: `/api/images/fullsize/${product.image}`,
      thumbnailUrl: `/api/images/thumbnails/${product.thumbnail}`
    };
    
    res.json({
      success: true,
      message: 'Product reserved successfully',
      product: productWithUrls
    });
  } catch (error) {
    console.error('Error reserving product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reserve product: ' + error.message
    });
  }
});

// ===== ADMIN ENDPOINTS =====

// Login endpoint
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body;
  
  if (password === ADMIN_PASSWORD) {
    req.session.authenticated = true;
    res.json({ success: true, message: 'Authentication successful' });
  } else {
    res.status(401).json({ success: false, error: 'Invalid password' });
  }
});

// Logout endpoint
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true, message: 'Logged out successfully' });
});

// Check authentication status
app.get('/api/admin/status', (req, res) => {
  res.json({ 
    authenticated: !!(req.session && req.session.authenticated) 
  });
});

// Wrapper function to handle multer errors
function handleMulterUpload(uploadMiddleware) {
  return (req, res, next) => {
    uploadMiddleware(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
              success: false,
              error: 'File too large. Maximum file size is 20MB. Please compress your image or choose a smaller file.'
            });
          } else if (err.code === 'LIMIT_FILE_COUNT') {
            return res.status(400).json({
              success: false,
              error: 'Too many files. Maximum 10 files allowed.'
            });
          } else {
            return res.status(400).json({
              success: false,
              error: `Upload error: ${err.message}`
            });
          }
        } else {
          // Handle other upload errors (like fileFilter errors)
          return res.status(400).json({
            success: false,
            error: err.message || 'File upload error occurred'
          });
        }
      }
      next();
    });
  };
}

// Add new product with image upload
app.post('/api/admin/products', requireAuth, handleMulterUpload(upload.array('images', 10)), async (req, res) => {
  try {
    const productsPath = path.join(__dirname, 'data', 'products.csv');
    const products = await readCSV(productsPath);
    const parsedProducts = products.map(parseProduct);
    
    // Get the next ID
    const maxId = parsedProducts.length > 0 
      ? Math.max(...parsedProducts.map(p => p.id || 0))
      : 0;
    const newId = maxId + 1;
    
    // Get product data from request body
    const { name, description, price, color, size, type, shape, squishiness, status } = req.body;
    
    // If shape is provided, use it for type (since TYPE field in products.csv contains Shape/Animal/Food from shapes.csv)
    // If type is provided directly, use that instead
    const productType = shape || type || '';
    
    // Handle image uploads
    let imageFilename = '';
    let thumbnailFilename = '';
    
    if (req.files && req.files.length > 0) {
      // Use the first uploaded image
      const uploadedFile = req.files[0];
      imageFilename = path.basename(uploadedFile.path);
      
      // Create thumbnail
      const thumbnailPath = path.join(
        __dirname, 
        'data', 
        'images', 
        'thumbnails', 
        `thumb_${imageFilename}`
      );
      
      await createThumbnail(uploadedFile.path, thumbnailPath);
      thumbnailFilename = `thumb_${imageFilename}`;
    }
    
    // Create new product
    const newProduct = {
      id: newId,
      name: name || '',
      description: description || '',
      price: parseFloat(price) || 0,
      color: color || '',
      size: size || '',
      type: productType || '',
      squishiness: parseInt(squishiness) || 0,
      status: status || 'available',
      image: imageFilename,
      thumbnail: thumbnailFilename,
      legacyId: '',
      reservedBy: null,
      reservedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    // Add to products array
    parsedProducts.push(newProduct);
    
    // Write back to CSV
    await writeProductsToCSV(parsedProducts);
    
    res.json({
      success: true,
      message: 'Product added successfully',
      product: newProduct
    });
  } catch (error) {
    console.error('Error adding product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to add product: ' + error.message
    });
  }
});

// Update existing product
app.put('/api/admin/products/:id', requireAuth, handleMulterUpload(upload.array('images', 10)), async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const productsPath = path.join(__dirname, 'data', 'products.csv');
    const products = await readCSV(productsPath);
    let parsedProducts = products.map(parseProduct);
    
    // Find the product
    const productIndex = parsedProducts.findIndex(p => p.id === productId);
    if (productIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Product not found'
      });
    }
    
    const existingProduct = parsedProducts[productIndex];
    const { name, description, price, color, size, type, shape, squishiness, status, reservedBy, reservedAt } = req.body;
    
    // If shape is provided, use it for type (since TYPE field contains Shape/Animal/Food)
    const productType = shape !== undefined ? shape : (type !== undefined ? type : existingProduct.type);
    
    // Update product fields
    if (name !== undefined) existingProduct.name = name;
    if (description !== undefined) existingProduct.description = description;
    if (price !== undefined) existingProduct.price = parseFloat(price);
    if (color !== undefined) existingProduct.color = color;
    if (size !== undefined) existingProduct.size = size;
    if (productType !== undefined) existingProduct.type = productType;
    if (squishiness !== undefined) existingProduct.squishiness = parseInt(squishiness);
    if (status !== undefined) existingProduct.status = status;
    
    // Handle reservation clearing
    if (reservedBy !== undefined) {
      existingProduct.reservedBy = reservedBy === '' ? null : reservedBy;
    }
    if (reservedAt !== undefined) {
      existingProduct.reservedAt = reservedAt === '' ? null : reservedAt;
    }
    
    // If status is being changed from reserved to something else, clear reservation
    if (status && status !== 'reserved' && existingProduct.status === 'reserved') {
      existingProduct.reservedBy = null;
      existingProduct.reservedAt = null;
    }
    
    // Handle new image upload if provided
    if (req.files && req.files.length > 0) {
      // Delete old images if they exist
      if (existingProduct.image) {
        const oldImagePath = path.join(__dirname, 'data', 'images', 'fullsize', existingProduct.image);
        const oldThumbPath = path.join(__dirname, 'data', 'images', 'thumbnails', existingProduct.thumbnail);
        
        if (fs.existsSync(oldImagePath)) fs.unlinkSync(oldImagePath);
        if (fs.existsSync(oldThumbPath)) fs.unlinkSync(oldThumbPath);
      }
      
      // Use the first uploaded image
      const uploadedFile = req.files[0];
      existingProduct.image = path.basename(uploadedFile.path);
      
      // Create thumbnail
      const thumbnailPath = path.join(
        __dirname, 
        'data', 
        'images', 
        'thumbnails', 
        `thumb_${existingProduct.image}`
      );
      
      await createThumbnail(uploadedFile.path, thumbnailPath);
      existingProduct.thumbnail = `thumb_${existingProduct.image}`;
    }
    
    existingProduct.updatedAt = new Date().toISOString();
    
    // Update the product in array
    parsedProducts[productIndex] = existingProduct;
    
    // Write back to CSV
    await writeProductsToCSV(parsedProducts);
    
    res.json({
      success: true,
      message: 'Product updated successfully',
      product: existingProduct
    });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update product: ' + error.message
    });
  }
});

// Delete products (bulk delete)
app.delete('/api/admin/products', requireAuth, async (req, res) => {
  try {
    const { ids } = req.body; // Array of product IDs to delete
    
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Product IDs array is required'
      });
    }
    
    const productsPath = path.join(__dirname, 'data', 'products.csv');
    const products = await readCSV(productsPath);
    let parsedProducts = products.map(parseProduct);
    
    // Filter out products to delete and collect their images
    const productsToDelete = parsedProducts.filter(p => ids.includes(p.id));
    const remainingProducts = parsedProducts.filter(p => !ids.includes(p.id));
    
    // Delete image files
    for (const product of productsToDelete) {
      if (product.image) {
        const imagePath = path.join(__dirname, 'data', 'images', 'fullsize', product.image);
        const thumbPath = path.join(__dirname, 'data', 'images', 'thumbnails', product.thumbnail);
        
        if (fs.existsSync(imagePath)) {
          fs.unlinkSync(imagePath);
        }
        if (fs.existsSync(thumbPath)) {
          fs.unlinkSync(thumbPath);
        }
      }
    }
    
    // Write remaining products back to CSV
    await writeProductsToCSV(remainingProducts);
    
    res.json({
      success: true,
      message: `Successfully deleted ${productsToDelete.length} product(s)`,
      deletedCount: productsToDelete.length
    });
  } catch (error) {
    console.error('Error deleting products:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete products: ' + error.message
    });
  }
});

// Serve frontend options (opt1, opt2, etc.) - dynamically handles any opt folder
app.get(/^\/opt(\d+)\/?$/, (req, res) => {
  const optNum = req.params[0];
  const optPath = path.join(__dirname, '..', 'frontend', `opt${optNum}`, 'index.html');

  // Check if folder exists
  if (fs.existsSync(optPath)) {
    res.sendFile(optPath);
  } else {
    res.status(404).send('Option not found');
  }
});

// Serve static files from opt folders (CSS, JS, HTML files, etc.)
app.get(/^\/opt(\d+)\/(.+)$/, (req, res) => {
  const optNum = req.params[0];
  const filePath = req.params[1];
  const fullPath = path.join(__dirname, '..', 'frontend', `opt${optNum}`, filePath);
 
  // Check if file exists
  if (fs.existsSync(fullPath)) {
    res.sendFile(fullPath);
  } else {
    res.status(404).send('File not found');
  }
});

// Serve frontend (default to opt1)
app.get('/', (req, res) => {
  console.log(__dirname);

  res.sendFile(path.join(__dirname, '..', 'frontend', 'opt1', 'index.html'));
  
});

// Serve test page
app.get('/test', (req, res) => {
  res.sendFile(path.join(__dirname, 'test.html'));
});

// Serve admin page
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// Global error handler middleware (must be last)
app.use((err, req, res, next) => {
  // If response already sent, delegate to default error handler
  if (res.headersSent) {
    return next(err);
  }
  
  // Handle multer errors that might slip through
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum file size is 20MB. Please compress your image or choose a smaller file.'
      });
    }
    return res.status(400).json({
      success: false,
      error: `Upload error: ${err.message}`
    });
  }
  
  // Handle other errors
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'An unexpected error occurred'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Frontend available at http://localhost:${PORT}`);
  console.log(`Admin panel available at http://localhost:${PORT}/admin`);
  console.log(`Test page available at http://localhost:${PORT}/test`);
  console.log(`API endpoints:`);
  console.log(`  GET /api/products - Get all products (with optional filters)`);
  console.log(`  GET /api/images/fullsize/:filename - Get fullsize image`);
  console.log(`  GET /api/images/thumbnails/:filename - Get thumbnail image`);
  console.log(`  GET /api/health - Health check`);
  console.log(`Admin endpoints:`);
  console.log(`  POST /api/admin/login - Login with password`);
  console.log(`  POST /api/admin/logout - Logout`);
  console.log(`  GET /api/admin/status - Check authentication status`);
  console.log(`  POST /api/admin/products - Add new product (requires auth)`);
  console.log(`  PUT /api/admin/products/:id - Update product (requires auth)`);
  console.log(`  DELETE /api/admin/products - Delete products (requires auth)`);
});

