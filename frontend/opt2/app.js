const API_BASE = '/api';
let filterExpanded = true;

// Toggle filter visibility
function toggleFilters() {
    const filterContent = document.getElementById('filterContent');
    const filterIcon = document.getElementById('filterToggleIcon');
    
    filterExpanded = !filterExpanded;
    filterContent.classList.toggle('show', filterExpanded);
    filterIcon.classList.toggle('rotated', !filterExpanded);
}

// Initialize filters as expanded
window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('filterContent').classList.add('show');
    loadAllProducts();
    
    // Set up form submit handler
    document.getElementById('filterForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const filters = {
            search: document.getElementById('search').value,
            color: document.getElementById('color').value,
            size: document.getElementById('size').value,
            type: document.getElementById('type').value,
            status: document.getElementById('status').value,
            minPrice: document.getElementById('minPrice').value,
            maxPrice: document.getElementById('maxPrice').value,
            minSquishiness: document.getElementById('minSquishiness').value,
            maxSquishiness: document.getElementById('maxSquishiness').value
        };
        fetchProducts(filters);
    });
});

function buildQueryString(filters) {
    const params = new URLSearchParams();
    Object.keys(filters).forEach(key => {
        if (filters[key] && filters[key] !== '') {
            params.append(key, filters[key]);
        }
    });
    return params.toString();
}

async function fetchProducts(filters = {}) {
    const queryString = buildQueryString(filters);
    const url = `${API_BASE}/products${queryString ? '?' + queryString : ''}`;
    
    document.getElementById('loading').style.display = 'block';
    document.getElementById('error').style.display = 'none';
    document.getElementById('productsContainer').innerHTML = '';

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.success) {
            displayProducts(data.products);
            document.getElementById('count').textContent = data.count;
        } else {
            showError(data.error || 'Failed to fetch products');
        }
    } catch (error) {
        showError('Error: ' + error.message);
    } finally {
        document.getElementById('loading').style.display = 'none';
    }
}

function displayProducts(products) {
    const container = document.getElementById('productsContainer');
    
    if (products.length === 0) {
        container.innerHTML = `
            <div class="col-12 empty-state">
                <div class="empty-state-icon">🔍</div>
                <h3>No squishies found!</h3>
                <p>Try adjusting your filters to see more products.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = products.map((product, index) => `
        <div class="product-card" onclick="showProductDetails(${index}, ${JSON.stringify(product).replace(/"/g, '&quot;')})" style="animation-delay: ${index * 0.05}s">
            <div class="product-image-wrapper">
                <img src="${product.thumbnailUrl}" 
                     class="product-image" 
                     alt="${product.name}"
                     onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\\'http://www.w3.org/2000/svg\\' width=\\'250\\' height=\\'250\\'%3E%3Crect fill=\\'%23e6e6fa\\' width=\\'250\\' height=\\'250\\'/%3E%3Ctext x=\\'50%25\\' y=\\'50%25\\' text-anchor=\\'middle\\' dy=\\'.3em\\' fill=\\'%23ff69b4\\' font-size=\\'16\\'%3ENo Image%3C/text%3E%3C/svg%3E'">
                ${product.status === 'available' ? '<div class="product-badge">Available</div>' : ''}
            </div>
            <div class="product-info">
                <div class="product-name">${product.name}</div>
                <div class="product-price">$${product.price.toFixed(2)}</div>
            </div>
        </div>
    `).join('');

    // Store products globally for modal access
    window.currentProducts = products;
}

function showProductDetails(index, product) {
    const modalBody = document.getElementById('modalBody');
    const modalTitle = document.getElementById('productModalLabel');
    
    modalTitle.textContent = product.name;
    
    modalBody.innerHTML = `
        <img src="${product.imageUrl}" 
             class="product-detail-image" 
             alt="${product.name}"
             onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\\'http://www.w3.org/2000/svg\\' width=\\'500\\' height=\\'500\\'%3E%3Crect fill=\\'%23e6e6fa\\' width=\\'500\\' height=\\'500\\'/%3E%3Ctext x=\\'50%25\\' y=\\'50%25\\' text-anchor=\\'middle\\' dy=\\'.3em\\' fill=\\'%23ff69b4\\' font-size=\\'20\\'%3ENo Image%3C/text%3E%3C/svg%3E'">
        
        <div class="product-detail-info">
            <div class="detail-item">
                <div class="detail-label"><i class="bi bi-currency-dollar"></i> Price:</div>
                <div class="detail-value"><strong>$${product.price.toFixed(2)}</strong></div>
            </div>
            <div class="detail-item">
                <div class="detail-label"><i class="bi bi-palette"></i> Color:</div>
                <div class="detail-value">${product.color}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label"><i class="bi bi-arrows-angle-expand"></i> Size:</div>
                <div class="detail-value">${product.size}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label"><i class="bi bi-tags"></i> Type:</div>
                <div class="detail-value">${product.type}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label"><i class="bi bi-heart-fill"></i> Squishiness:</div>
                <div class="detail-value">${product.squishiness}/10 ${'❤️'.repeat(Math.floor(product.squishiness / 2))}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label"><i class="bi bi-check-circle"></i> Status:</div>
                <div class="detail-value"><span class="badge bg-success">${product.status}</span></div>
            </div>
            ${product.description ? `
                <div class="detail-description">
                    <strong><i class="bi bi-info-circle"></i> Description:</strong><br>
                    ${product.description.replace(/\n/g, '<br>')}
                </div>
            ` : ''}
        </div>
    `;
    
    const modal = new bootstrap.Modal(document.getElementById('productModal'));
    modal.show();
}

function showError(message) {
    const errorDiv = document.getElementById('error');
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
}

function clearFilters() {
    document.getElementById('filterForm').reset();
    loadAllProducts();
}

function loadAllProducts() {
    fetchProducts();
}

