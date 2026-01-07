// API base
const API_BASE = '/api';

// Load ads
async function loadAds() {
  try {
    const response = await fetch(`${API_BASE}/ads`);
    const ads = await response.json();
    const adsContainer = document.getElementById('ads');
    adsContainer.innerHTML = ads.map(ad => `
      <div class="bg-white p-4 rounded-lg shadow-md">
        <h4 class="font-bold">${ad.title}</h4>
        <p>${ad.description}</p>
        <p>Prix: ${ad.price} FCFA</p>
        ${ad.phone ? `<p>Contact: ${ad.phone}</p>` : '<p>Contact masqué</p>'}
      </div>
    `).join('');
  } catch (error) {
    console.error('Failed to load ads', error);
  }
}

// Register
document.getElementById('sendOtp').addEventListener('click', async () => {
  const phone = document.getElementById('phone').value;
  try {
    const response = await fetch(`${API_BASE}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
    const result = await response.json();
    alert(result.message);
  } catch (error) {
    alert('Error sending OTP');
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const phone = document.getElementById('phone').value;
  const password = document.getElementById('password').value;
  const otp = document.getElementById('otp').value;
  const securityQuestions = {
    'Quel est votre animal préféré?': 'chat' // Mock
  };
  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password, otp, securityQuestions })
    });
    const result = await response.json();
    alert(result.message);
  } catch (error) {
    alert('Registration failed');
  }
});

// Login
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const phone = document.getElementById('loginPhone').value;
  const password = document.getElementById('loginPassword').value;
  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, password })
    });
    const result = await response.json();
    if (result.token) {
      localStorage.setItem('token', result.token);
      alert('Logged in');
    } else {
      alert(result.error);
    }
  } catch (error) {
    alert('Login failed');
  }
});

// Load ads on page load
loadAds();