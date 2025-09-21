// app.js
// Thay YOUR_API_KEY bằng API key của bạn nếu cần
const API_KEY = '62ee91d8a2a11e0e93c4ad4293957948';
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';

const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const geoBtn = document.getElementById('geoBtn');
const unitToggle = document.getElementById('unitToggle');
const resultEl = document.getElementById('result');
const messageEl = document.getElementById('message');
const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";
const DEFAULT_CENTER = { lat: 14.0583, lon: 108.2772 };

let lastQuery = null;
let lastCoords = null;


/* --- helper đổi màu chữ theo nền --- */
function setTextColorFromBg(imgUrl){
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = function(){
    const canvas = document.createElement("canvas");
    canvas.width = this.width / 20;
    canvas.height = this.height / 20;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(this, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    
    let r=0,g=0,b=0,count=0;
    for(let i=0;i<data.length;i+=4){
      r+=data[i]; g+=data[i+1]; b+=data[i+2]; count++;
    }
    r/=count; g/=count; b/=count;
    const brightness = (0.299*r + 0.587*g + 0.114*b);

    document.documentElement.style.setProperty("--text-color", brightness > 150 ? "#111" : "#fff");
  };
  img.src = imgUrl;
}



/* --- Helper UI --- */
function setMessage(text, isError = false){
  messageEl.textContent = text;
  messageEl.style.color = isError ? '#b00020' : '';
}

function clearResult(){ resultEl.innerHTML = ''; }

function getIconUrl(iconCode){
  return `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
}

function formatLocalTime(dt, tz){
  try{
    const ms = (dt + tz) * 1000;
    const d = new Date(ms);
    const s = d.toUTCString().replace('GMT','').trim();
    return s;
  }catch(e){
    return '';
  }
}

/* --- RENDER --- */
function renderWeather(data, units){
  clearResult();

  const icon = data.weather[0].icon;
  const description = data.weather[0].description;
  const temp = Math.round(data.main.temp);
  const feels = Math.round(data.main.feels_like);
  const humidity = data.main.humidity;
  const wind = data.wind && data.wind.speed ? data.wind.speed : '—';
  const country = data.sys.country;
  const city = data.name;
  const localTime = formatLocalTime(data.dt, data.timezone);

  const unitSym = units === 'metric' ? '°C' : '°F';

  resultEl.innerHTML = `
    <div class="weather-icon">
      <img src="${getIconUrl(icon)}" alt="${description}" />
    </div>
    <div class="details">
      <h2>${city} — ${country}</h2>
      <p style="text-transform:capitalize">${description}</p>
      <p><strong>${temp}${unitSym}</strong> (Feels like ${feels}${unitSym})</p>
      <p>Độ ẩm: ${humidity}% • Gió: ${wind} m/s</p>
      <p style="font-size:0.85rem; color:#666">Cập nhật: ${localTime}</p>
    </div>
  `;

  // ✅ Gọi hàm đổi nền
  updateBackgrounds(data.weather[0].main, `${city}, Việt Nam`);

}


/* --- FETCH --- */
async function fetchWeatherByCity(city, units='metric'){
  if(!city) { setMessage('Vui lòng nhập tên tỉnh/thành phố', true); return; }
  setMessage('Đang tải...');
  clearResult();
  lastQuery = { city, units };
  try{
    // thêm ,VN để chắc chắn lấy ở Việt Nam
    const query = city.trim().toLowerCase().includes(',vn') ? city : `${city},VN`;
    const url = `${BASE_URL}?q=${encodeURIComponent(query)}&units=${units}&appid=${API_KEY}&lang=vi`;
    const res = await fetch(url);
    if(!res.ok){
      const err = await res.json().catch(()=>({message:res.statusText}));
      throw new Error(err.message || `Lỗi ${res.status}`);
    }
    const data = await res.json();
    renderWeather(data, units);
    setMessage('');
  }catch(err){
    setMessage('Lỗi: ' + err.message, true);
  }
}


async function fetchWeatherByCoords(lat, lon, units='metric'){
  setMessage('Đang tải...');
  clearResult();
  lastCoords = { lat, lon, units };
  try{
    const url = `${BASE_URL}?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}&lang=vi`;
    const res = await fetch(url);
    if(!res.ok){
      const err = await res.json().catch(()=>({message:res.statusText}));
      throw new Error(err.message || `Lỗi ${res.status}`);
    }
    const data = await res.json();
    renderWeather(data, units);
    setMessage('');
  }catch(err){
    setMessage('Lỗi: ' + err.message, true);
  }
}

/* --- Background utilities --- */

// ánh xạ ngắn gọn trạng thái thời tiết sang key
function normalizeWeatherKey(main){
  if(!main) return 'default';
  const w = main.toLowerCase();
  if(w.includes('clear')) return 'clear';
  if(w.includes('cloud')) return 'clouds';
  if(w.includes('rain') || w.includes('drizzle')) return 'rain';
  if(w.includes('snow')) return 'snow';
  if(w.includes('thunder')) return 'thunder';
  if(w.includes('mist') || w.includes('fog') || w.includes('haze')) return 'mist';
  return 'default';
}

// đường dẫn ảnh local (tuỳ chọn). Nếu bạn tạo folder images/weather, đặt ảnh ở đây:
const localWeatherBackgrounds = {
  clear: 'images/weather/clear.jpg',
  clouds: 'images/weather/clouds.jpg',
  rain: 'images/weather/rain.jpg',
  snow: 'images/weather/snow.jpg',
  thunder: 'images/weather/thunder.jpg',
  mist: 'images/weather/mist.jpg'
};

// helper tạo url Unsplash "no-key" (random ảnh khớp query)
function unsplashUrlFor(query, w=1600, h=900){
  return `https://source.unsplash.com/${w}x${h}/?${encodeURIComponent(query)}`;
}

// preload image (returns url if success)
function preloadImage(url){
  return new Promise((resolve, reject) => {
    if(!url) return reject(new Error('No url'));
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => reject(new Error('Cannot load ' + url));
    img.src = url;
  });
}

// overlay darkness tuỳ weather (giúp readability)
function overlayForWeather(key){
  switch(key){
    case 'clear': return 'rgba(3,16,37,0.10)';
    case 'clouds': return 'rgba(6,18,36,0.18)';
    case 'rain': return 'rgba(6,18,36,0.28)';
    case 'snow': return 'rgba(6,18,36,0.12)';
    case 'thunder': return 'rgba(6,18,36,0.36)';
    case 'mist': return 'rgba(6,18,36,0.20)';
    default: return 'rgba(6,18,36,0.16)';
  }
}

/* MAIN: chọn và set backgrounds */
const UNSPLASH_ACCESS_KEY = "3S6coTWW3zuih38QqLNIJUAQrlt1NdoNxwmE4hIOcWo"; // thay bằng key bạn lấy

async function updateBackgrounds(weatherMain, cityName){
  const overlay = overlayForWeather(normalizeWeatherKey(weatherMain));

  try {
    const res = await fetch(
      `https://api.unsplash.com/photos/random?query=${encodeURIComponent(cityName)}&orientation=landscape&client_id=${UNSPLASH_ACCESS_KEY}`
    );
    const data = await res.json();

    if (data && data.urls && data.urls.full) {
      const cityUrl = data.urls.full;

      // ✅ set vào CSS variables thay vì body.style.backgroundImage
      document.documentElement.style.setProperty("--bg-city", `url("${cityUrl}")`);
      document.documentElement.style.setProperty("--bg-overlay", overlay);

      // ✅ đổi màu chữ theo ảnh nền
      setTextColorFromBg(cityUrl);

    } else {
      console.warn("Không lấy được ảnh Unsplash", data);
    }
  } catch (err) {
    console.error("Unsplash error", err);
  }
}





/* Load last bg from sessionStorage on startup (optional) */
(function restoreBg(){
  try{
    const raw = sessionStorage.getItem('lastBg');
    if(!raw) return;
    const {weather, city, overlay} = JSON.parse(raw);
    if(weather) document.documentElement.style.setProperty('--bg-weather', `url("${weather}")`);
    if(city) document.documentElement.style.setProperty('--bg-city', `url("${city}")`);
    if(overlay) document.documentElement.style.setProperty('--bg-overlay', overlay);
  }catch(e){}
})();

/* --- Event listeners --- */
searchBtn.addEventListener('click', ()=>{
  const city = cityInput.value.trim();
  fetchWeatherByCity(city, unitToggle.value);
});

cityInput.addEventListener('keydown', (e)=>{
  if(e.key === 'Enter') {
    fetchWeatherByCity(cityInput.value.trim(), unitToggle.value);
  }
});

geoBtn.addEventListener('click', ()=>{
  if(!navigator.geolocation){
    setMessage('Trình duyệt không hỗ trợ Geolocation', true); return;
  }
  setMessage('Đang lấy vị trí...');
  navigator.geolocation.getCurrentPosition(
    pos => {
      const { latitude, longitude } = pos.coords;
      fetchWeatherByCoords(latitude, longitude, unitToggle.value);
    },
    err => {
      setMessage('Không thể lấy vị trí: ' + err.message, true);
    },
    { timeout: 10000 }
  );
});

unitToggle.addEventListener('change', ()=>{
  const units = unitToggle.value;
  if(lastQuery && lastQuery.city){
    fetchWeatherByCity(lastQuery.city, units);
  } else if(lastCoords && lastCoords.lat){
    fetchWeatherByCoords(lastCoords.lat, lastCoords.lon, units);
  }
});

