# Squishies and Stuff - Backend API

Backend API for the Squishies and Stuff inventory management system. Built with Node.js and Express, using CSV files for data storage.

## Features

- **Products API**: GET endpoint to retrieve products with filtering capabilities
- **Image Serving**: Endpoints to serve fullsize and thumbnail images
- **CSV-based Storage**: All data stored in CSV files for simplicity
- **Query Filtering**: Filter products by color, size, type, status, price range, squishiness, and search terms

## Setup

### Prerequisites

- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

The server will start on `http://localhost:3000` by default.

## API Endpoints

### Get Products
**GET** `/api/products`

Returns a JSON list of all available products. Supports query parameters for filtering.

**Query Parameters:**
- `color` - Filter by color (e.g., `Red`, `Pink`, `Multi-color`)
- `size` - Filter by size (`Tiny`, `Small`, `Medium`, `Large`)
- `type` - Filter by type (`Shape`, `Animal`, `Food`)
- `status` - Filter by status (`available`)
- `minPrice` - Minimum price (number)
- `maxPrice` - Maximum price (number)
- `minSquishiness` - Minimum squishiness rating (1-10)
- `maxSquishiness` - Maximum squishiness rating (1-10)
- `search` - Search in product name or description (case-insensitive)

**Example Requests:**
```bash
# Get all products
GET /api/products

# Get products by color
GET /api/products?color=Red

# Get products by size and type
GET /api/products?size=Small&type=Animal

# Get products in price range
GET /api/products?minPrice=2&maxPrice=5

# Search products
GET /api/products?search=noodle

# Combined filters
GET /api/products?color=Pink&size=Small&minPrice=2&maxPrice=6
```

**Response Format:**
```json
{
  "success": true,
  "count": 18,
  "products": [
    {
      "id": 1,
      "name": "light rainbow orbe squishy",
      "description": "nice and satisfying also cool",
      "price": 2.00,
      "color": "Red",
      "size": "Small",
      "type": "Shape",
      "squishiness": 8,
      "status": "available",
      "image": "images-1765743915785-793005199.jpeg",
      "thumbnail": "thumb_images-1765743915785-793005199.jpeg",
      "imageUrl": "/api/images/fullsize/images-1765743915785-793005199.jpeg",
      "thumbnailUrl": "/api/images/thumbnails/thumb_images-1765743915785-793005199.jpeg",
      "legacyId": "product_1765743940813_39owdw8gr",
      "reservedBy": null,
      "reservedAt": null,
      "createdAt": "2025-12-14T20:25:40.813Z",
      "updatedAt": "2025-12-14T22:27:58.672Z"
    }
  ]
}
```

### Get Fullsize Image
**GET** `/api/images/fullsize/:filename`

Serves a fullsize product image.

**Example:**
```
GET /api/images/fullsize/images-1765743915785-793005199.jpeg
```

### Get Thumbnail Image
**GET** `/api/images/thumbnails/:filename`

Serves a thumbnail product image.

**Example:**
```
GET /api/images/thumbnails/thumb_images-1765743915785-793005199.jpeg
```

### Health Check
**GET** `/api/health`

Returns server health status.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-12-16T10:30:00.000Z"
}
```

## Testing

A test page is available at `http://localhost:3000` when the server is running. This page provides:
- Interactive form to test all filter parameters
- Visual display of products with images
- Click on thumbnails to view fullsize images
- Real-time API testing

You can also test endpoints using curl:

```bash
# Get all products
curl http://localhost:3000/api/products

# Filter by color
curl "http://localhost:3000/api/products?color=Red"

# Search
curl "http://localhost:3000/api/products?search=noodle"
```

## Data Structure

All data is stored in CSV files in the `data/` directory:

- `products.csv` - Main product data
- `colors.csv` - Available colors
- `sizes.csv` - Available sizes
- `types.csv` - Product types
- `shapes.csv` - Product shapes/categories
- `status.csv` - Product statuses

Images are stored in:
- `data/images/fullsize/` - Full resolution images
- `data/images/thumbnails/` - Thumbnail images

## Deployment to AWS Lightsail

### Prerequisites
- AWS account
- AWS Lightsail instance (Node.js blueprint recommended)
- Domain name configured (squishiesandstuff.com)

### Steps

1. **Prepare the application:**
   - Ensure all dependencies are listed in `package.json`
   - Test locally to ensure everything works

2. **Create Lightsail Instance:**
   - Go to AWS Lightsail console
   - Create a new instance
   - Choose Node.js blueprint or Ubuntu
   - Select appropriate instance size
   - Name it (e.g., `squishies-backend`)

3. **Connect to your instance:**
   ```bash
   # Use Lightsail browser-based SSH or connect via SSH key
   ```

4. **Install Node.js (if not using Node.js blueprint):**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

5. **Upload your application:**
   ```bash
   # Option 1: Use git
   git clone <your-repo-url>
   cd SquishiesV2/backend
   
   # Option 2: Use scp to upload files
   # scp -r backend/* user@your-instance-ip:/home/user/app/
   ```

6. **Install dependencies:**
   ```bash
   npm install --production
   ```

7. **Set up PM2 (Process Manager):**
   ```bash
   sudo npm install -g pm2
   pm2 start server.js --name squishies-api
   pm2 save
   pm2 startup  # Follow instructions to enable auto-start on reboot
   ```

8. **Configure environment variables:**
   ```bash
   # Create .env file if needed
   # PORT=3000
   ```

9. **Set up reverse proxy with Nginx:**
   ```bash
   sudo apt-get update
   sudo apt-get install nginx
   
   # Create nginx config
   sudo nano /etc/nginx/sites-available/squishies
   ```
   
   Add this configuration:
   ```nginx
   server {
       listen 80;
       server_name squishiesandstuff.com www.squishiesandstuff.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
   
   Enable the site:
   ```bash
   sudo ln -s /etc/nginx/sites-available/squishies /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl restart nginx
   ```

10. **Configure SSL with Let's Encrypt:**
    ```bash
    sudo apt-get install certbot python3-certbot-nginx
    sudo certbot --nginx -d squishiesandstuff.com -d www.squishiesandstuff.com
    ```

11. **Configure DNS:**
    - In Lightsail, go to Networking
    - Create a static IP and attach it to your instance
    - Point your domain's A record to the static IP

12. **Firewall Configuration:**
    - In Lightsail Networking, ensure ports 80, 443, and 22 are open
    - The Node.js app runs on port 3000 (internal only, proxied by Nginx)

### Post-Deployment

- Monitor logs: `pm2 logs squishies-api`
- Restart app: `pm2 restart squishies-api`
- Check status: `pm2 status`

## Environment Variables

You can set the following environment variables:

- `PORT` - Server port (default: 3000)

Example:
```bash
PORT=8080 npm start
```

## Project Structure

```
backend/
├── data/
│   ├── products.csv
│   ├── colors.csv
│   ├── sizes.csv
│   ├── types.csv
│   ├── shapes.csv
│   ├── status.csv
│   └── images/
│       ├── fullsize/
│       └── thumbnails/
├── server.js
├── test.html
├── package.json
└── README.md
```

## Future Enhancements

- Add authentication for admin endpoints
- Add POST/PUT/DELETE endpoints for product management
- Add image upload functionality
- Add inventory tracking
- Add order management
- Migrate to database (PostgreSQL/MySQL) for production scalability

## License

ISC

