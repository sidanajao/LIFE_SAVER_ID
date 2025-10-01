/**
 * LifeSaver ID - Emergency information app
 * A reliable companion for critical moments
 */

// App configuration constants
const STORAGE_KEY = 'lifesaver-data';
const SETTINGS_KEY = 'lifesaver-settings';
const DEFAULT_SOS_DELAY = 2; // seconds before auto-calling
const DEFAULT_FALLBACK_NUMBER = '911';
const SHAKE_THRESHOLD = 15; // m/s² - sensitivity for shake detection
const SHAKE_TIMEOUT = 1000; // ms - cooldown between shake events
const DOUBLE_TAP_TIMEOUT = 300; // ms - max time for double-tap

// Fresh start data template
const defaultData = {
  name: '',
  bloodType: '',
  allergies: '',
  medications: '',
  medicalConditions: '',
  organDonor: false,
  emergencyInstructions: '',
  contacts: []
};

// Default user preferences
const defaultSettings = {
  sosAutocall: false,
  flashlightEnabled: false,
  shakeOpen: false,
  shakeFlashlight: false,
  shakeSos: false,
  sosDelay: DEFAULT_SOS_DELAY,
  fallbackNumber: DEFAULT_FALLBACK_NUMBER,
  customSosSound: null,
  sosAudioEnabled: true,
  darkMode: false
};

// Quick access to all our UI elements
const elements = {
  // Main app screens
  emergencyCard: document.getElementById('emergency-card'),
  editScreen: document.getElementById('edit-screen'),

  // Emergency card display elements
  displayName: document.getElementById('display-name'),
  displayBloodType: document.getElementById('display-blood-type'),
  displayAllergies: document.getElementById('display-allergies'),
  displayMedications: document.getElementById('display-medications'),
  displayConditions: document.getElementById('display-conditions'),
  displayOrganDonor: document.getElementById('display-organ-donor'),
  displayEmergencyInstructions: document.getElementById('display-emergency-instructions'),
  organDonorRow: document.getElementById('organ-donor-row'),
  emergencyInstructionsRow: document.getElementById('emergency-instructions-row'),
  contactsList: document.getElementById('contacts-list'),
  callPrimaryBtn: document.getElementById('call-primary-btn'),
  callAllBtn: document.getElementById('call-all-btn'),
  sosBtn: document.getElementById('sos-btn'),
  flashlightBtn: document.getElementById('flashlight-btn'),
  locationBtn: document.getElementById('location-btn'),
  editBtn: document.getElementById('edit-btn'),
  settingsBtn: document.getElementById('settings-btn'),

  // Edit form controls
  editForm: document.getElementById('edit-form'),
  nameInput: document.getElementById('name-input'),
  bloodTypeSelect: document.getElementById('blood-type-select'),
  allergiesTextarea: document.getElementById('allergies-textarea'),
  medicationsTextarea: document.getElementById('medications-textarea'),
  conditionsTextarea: document.getElementById('conditions-textarea'),
  organDonorCheckbox: document.getElementById('organ-donor-checkbox'),
  emergencyInstructionsTextarea: document.getElementById('emergency-instructions-textarea'),
  instructionTemplateSelect: document.getElementById('instruction-template-select'),
  contactsEditor: document.getElementById('contacts-editor'),
  addContactBtn: document.getElementById('add-contact-btn'),
  backToCardBtn: document.getElementById('back-to-card-btn'),
  saveBtn: document.getElementById('save-btn'),

  // Settings panel
  settingsModal: document.getElementById('settings-modal'),
  closeSettingsBtn: document.getElementById('close-settings-btn'),
  sosAutocallToggle: document.getElementById('sos-autocall-toggle'),
  flashlightToggle: document.getElementById('flashlight-toggle'),
  shakeOpenToggle: document.getElementById('shake-open-toggle'),
  shakeFlashlightToggle: document.getElementById('shake-flashlight-toggle'),
  shakeSosToggle: document.getElementById('shake-sos-toggle'),
  sosAudioToggle: document.getElementById('sos-audio-toggle'),
  darkModeToggle: document.getElementById('dark-mode-toggle'),
  sosDelayInput: document.getElementById('sos-delay-input'),
  fallbackNumberInput: document.getElementById('fallback-number-input'),
  sosSoundInput: document.getElementById('sos-sound-input'),
  exportBtn: document.getElementById('export-btn'),
  importBtn: document.getElementById('import-btn'),
  importFileInput: document.getElementById('import-file-input'),

  // PWA installation
  installPrompt: document.getElementById('install-prompt'),
  installBtn: document.getElementById('install-btn'),
  dismissInstallBtn: document.getElementById('dismiss-install-btn'),

  // SOS loading
  sosLoading: document.getElementById('sos-loading'),
  cancelSosBtn: document.getElementById('cancel-sos-btn'),

  // QR Code
  qrBtn: document.getElementById('qr-btn'),
  qrModal: document.getElementById('qr-modal'),
  closeQrBtn: document.getElementById('close-qr-btn'),
  qrCodeContainer: document.getElementById('qr-code-container'),
  downloadQrBtn: document.getElementById('download-qr-btn'),
  shareQrBtn: document.getElementById('share-qr-btn')
};

// Current app state - keeps everything in sync
let currentData = { ...defaultData };
let currentSettings = { ...defaultSettings };
let deferredPrompt = null; // For PWA install prompt
let flashlightStream = null; // Camera stream for flashlight
let shakeListener = null; // Device motion listener
let lastShakeTime = 0;
let lastTapTime = 0;
let sosAudio = null; // Preloaded alarm sound
let customSosAudio = null; // User-uploaded custom sound
let sosTimeout = null; // Timeout for SOS activation

// Data persistence helpers
function loadFromStorage() {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      currentData = { ...defaultData, ...JSON.parse(savedData) };
    }

    const savedSettings = localStorage.getItem(SETTINGS_KEY);
    if (savedSettings) {
      currentSettings = { ...defaultSettings, ...JSON.parse(savedSettings) };
    }
  } catch (error) {
    console.error('Had trouble loading your saved data:', error);
  }
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentData));
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings));
  } catch (error) {
    console.error('Could not save your data:', error);
    alert('Unable to save changes. Your device storage might be full.');
  }
}

function validatePhoneNumber(phone) {
  // Clean up the number and check if it looks valid
  const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
  return /^\+?[0-9]{7,15}$/.test(cleanPhone);
}

function formatPhoneForTel(phone) {
  // Strip formatting for tel: links
  return phone.replace(/[\s\-\(\)]/g, '');
}

function showScreen(screenElement) {
  // Switch between different app views
  document.querySelectorAll('.screen').forEach(screen => {
    screen.classList.remove('active');
  });
  screenElement.classList.add('active');
}

function vibrate(pattern) {
  // Gentle haptic feedback when supported
  if ('vibrate' in navigator && currentSettings.vibrationEnabled !== false) {
    navigator.vibrate(pattern);
  }
}

// PWA setup for offline functionality
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/service-worker.js')
      .then(registration => {
        console.log('Service worker is ready to handle offline mode:', registration);
      })
      .catch(error => {
        console.error('Service worker registration failed:', error);
      });
  }
}

function handleInstallPrompt() {
  // Show install prompt when appropriate
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    elements.installPrompt.classList.add('show');
    elements.installPrompt.setAttribute('aria-hidden', 'false');
  });

  elements.installBtn.addEventListener('click', () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(choice => {
        if (choice.outcome === 'accepted') {
          console.log('User chose to install the app');
        }
        deferredPrompt = null;
        elements.installPrompt.classList.remove('show');
        elements.installPrompt.setAttribute('aria-hidden', 'true');
      });
    }
  });

  elements.dismissInstallBtn.addEventListener('click', () => {
    elements.installPrompt.classList.remove('show');
    elements.installPrompt.setAttribute('aria-hidden', 'true');
  });
}

// Flashlight control using device camera
async function toggleFlashlight() {
  if (!currentSettings.flashlightEnabled) {
    alert('Please enable flashlight in settings first.');
    return;
  }

  // Request camera permission first
  try {
    const permission = await navigator.permissions.query({ name: 'camera' });
    if (permission.state === 'denied') {
      alert('Camera permission is required for flashlight. Please enable it in your browser settings.');
      return;
    }
  } catch (error) {
    // Permissions API not supported, continue anyway
  }

  try {
    if (flashlightStream) {
      // Turn it off
      const track = flashlightStream.getVideoTracks()[0];
      const capabilities = track.getCapabilities();
      if ('torch' in capabilities) {
        await track.applyConstraints({ advanced: [{ torch: false }] });
      }
      track.stop();
      flashlightStream = null;
      elements.flashlightBtn.textContent = '🔦 Flashlight';
      vibrate([100]); // Quick feedback
    } else {
      // Turn it on
      flashlightStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });

      const track = flashlightStream.getVideoTracks()[0];
      const capabilities = track.getCapabilities();

      if ('torch' in capabilities) {
        await track.applyConstraints({ advanced: [{ torch: true }] });
        elements.flashlightBtn.textContent = '🔦 Flashlight ON';
        vibrate([100, 100, 100]); // Triple buzz for success
      } else {
        // Not supported on this device
        track.stop();
        flashlightStream = null;
        alert('Flashlight not supported on this device. Try your phone\'s built-in flashlight instead.');
      }
    }
  } catch (error) {
    console.error('Flashlight issue:', error);
    alert('Can\'t access flashlight. Please check camera permissions and try again.');
  }
}

// Location sharing functionality
async function shareLocation() {
  if (!('geolocation' in navigator)) {
    alert('Geolocation is not supported by this browser.');
    return;
  }

  try {
    // Request location permission and get current position
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      });
    });

    const { latitude, longitude, accuracy } = position.coords;

    // Create Google Maps link
    const mapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;

    // Create location message
    const locationMessage = `EMERGENCY LOCATION: ${mapsUrl}\nAccuracy: ±${Math.round(accuracy)}m\nTime: ${new Date().toLocaleString()}`;

    // Try to share via Web Share API first (mobile)
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Emergency Location',
          text: locationMessage,
          url: mapsUrl
        });
        return;
      } catch (error) {
        // User cancelled or share failed, fall back to clipboard
      }
    }

    // Fallback: copy to clipboard
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(locationMessage);
      alert('Location copied to clipboard! You can now paste it in a message or call.');
    } else {
      // Last resort: show alert with location
      alert(`Location: ${mapsUrl}\n\nPlease share this link with emergency contacts.`);
    }

    vibrate([100, 100, 100]); // Success feedback

  } catch (error) {
    console.error('Location error:', error);
    let errorMessage = 'Unable to get your location. ';

    if (error.code === 1) {
      errorMessage += 'Please enable location permissions in your browser settings.';
    } else if (error.code === 2) {
      errorMessage += 'Location unavailable. Check your GPS signal.';
    } else if (error.code === 3) {
      errorMessage += 'Location request timed out. Try again.';
    } else {
      errorMessage += 'Please try again or share your location manually.';
    }

    alert(errorMessage);
  }
}

// QR Code functionality
function generateEmergencyQR() {
  // Create emergency data object
  const emergencyData = {
    name: currentData.name,
    bloodType: currentData.bloodType,
    allergies: currentData.allergies,
    medications: currentData.medications,
    medicalConditions: currentData.medicalConditions,
    organDonor: currentData.organDonor,
    emergencyInstructions: currentData.emergencyInstructions,
    contacts: currentData.contacts.map(c => ({
      name: c.name,
      phone: c.phone,
      primary: c.primary
    })),
    generated: new Date().toISOString()
  };

  // Convert to JSON string
  const qrData = JSON.stringify(emergencyData);

  // Clear previous QR code
  elements.qrCodeContainer.innerHTML = '';

  // Generate QR code
  new QRCode(elements.qrCodeContainer, {
    text: qrData,
    width: 256,
    height: 256,
    colorDark: "#000000",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.M
  });

  elements.qrModal.setAttribute('aria-hidden', 'false');
}

function downloadQRCode() {
  // Create emergency data
  const emergencyData = {
    name: currentData.name,
    bloodType: currentData.bloodType,
    allergies: currentData.allergies,
    medications: currentData.medications,
    medicalConditions: currentData.medicalConditions,
    organDonor: currentData.organDonor,
    emergencyInstructions: currentData.emergencyInstructions,
    contacts: currentData.contacts,
    generated: new Date().toISOString()
  };

  const dataStr = JSON.stringify(emergencyData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `emergency-info-${currentData.name || 'user'}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function shareQRCode() {
  const emergencyData = {
    name: currentData.name,
    bloodType: currentData.bloodType,
    allergies: currentData.allergies,
    medications: currentData.medications,
    medicalConditions: currentData.medicalConditions,
    organDonor: currentData.organDonor,
    emergencyInstructions: currentData.emergencyInstructions,
    contacts: currentData.contacts,
    generated: new Date().toISOString()
  };

  const dataStr = JSON.stringify(emergencyData, null, 2);

  if (navigator.share) {
    navigator.share({
      title: 'Emergency Information',
      text: 'Emergency medical information and contacts',
      files: [new File([dataStr], 'emergency-info.json', { type: 'application/json' })]
    }).catch(() => {
      // Fallback to clipboard
      navigator.clipboard.writeText(dataStr).then(() => {
        alert('Emergency information copied to clipboard!');
      });
    });
  } else {
    navigator.clipboard.writeText(dataStr).then(() => {
      alert('Emergency information copied to clipboard!');
    });
  }
}

// Motion detection for gesture controls
function startShakeDetection() {
  if (!('DeviceMotionEvent' in window)) {
    console.warn('Shake detection not available on this device');
    return;
  }

  let lastX = 0, lastY = 0, lastZ = 0;
  let lastTime = 0;

  shakeListener = event => {
    const acceleration = event.accelerationIncludingGravity;
    if (!acceleration) return;

    const now = Date.now();
    if (now - lastTime < 100) return; // Prevent too frequent checks

    const deltaX = Math.abs(acceleration.x - lastX);
    const deltaY = Math.abs(acceleration.y - lastY);
    const deltaZ = Math.abs(acceleration.z - lastZ);

    if (deltaX + deltaY + deltaZ > SHAKE_THRESHOLD) {
      if (now - lastShakeTime > SHAKE_TIMEOUT) {
        handleShake();
        lastShakeTime = now;
      }
    }

    lastX = acceleration.x;
    lastY = acceleration.y;
    lastZ = acceleration.z;
    lastTime = now;
  };

  window.addEventListener('devicemotion', shakeListener);
}

function stopShakeDetection() {
  if (shakeListener) {
    window.removeEventListener('devicemotion', shakeListener);
    shakeListener = null;
  }
}

function handleShake() {
  // Respond to shake based on user preferences
  if (currentSettings.shakeOpen && !elements.emergencyCard.classList.contains('active')) {
    showScreen(elements.emergencyCard);
    vibrate([200]);
  } else if (currentSettings.shakeFlashlight) {
    toggleFlashlight();
  } else if (currentSettings.shakeSos) {
    triggerSOS();
  }
}

// Emergency alarm system
async function loadSosAudio() {
  if (sosAudio) return sosAudio;

  try {
    sosAudio = new Audio('/assets/sos-alarm.mp3');
    sosAudio.loop = true;
    sosAudio.volume = 1.0;
    return sosAudio;
  } catch (error) {
    console.error('Could not load emergency alarm sound:', error);
    return null;
  }
}

async function playSosAlarm() {
  const audio = await loadSosAudio();
  if (audio) {
    audio.currentTime = 0;
    audio.play().catch(error => {
      console.error('Could not play emergency alarm:', error);
    });
  }
}

function stopSosAlarm() {
  if (sosAudio) {
    sosAudio.pause();
    sosAudio.currentTime = 0;
  }
}

async function triggerSOS() {
  // Show loading screen
  elements.sosLoading.setAttribute('aria-hidden', 'false');

  // Clear any existing timeout
  if (sosTimeout) {
    clearTimeout(sosTimeout);
  }

  // Set timeout for 3 seconds
  sosTimeout = setTimeout(async () => {
    // Hide loading screen
    elements.sosLoading.setAttribute('aria-hidden', 'true');

    // Sound the alarm if enabled
    if (currentSettings.sosAudioEnabled) {
      await playSosAlarm();
    }

    // Strong vibration pattern
    vibrate([500, 200, 500, 200, 500]);

    // Auto-dial emergency contact if enabled
    if (currentSettings.sosAutocall) {
      setTimeout(() => {
        const primaryContact = currentData.contacts.find(c => c.primary);
        let phoneNumber = null;
        if (primaryContact && primaryContact.phone) {
          phoneNumber = primaryContact.phone;
        } else if (currentSettings.fallbackNumber) {
          phoneNumber = currentSettings.fallbackNumber;
        }

        if (phoneNumber) {
          if (confirm(`SOS activated. Call emergency contact: ${phoneNumber}?`)) {
            window.location.href = `tel:${formatPhoneForTel(phoneNumber)}`;
          }
        }
      }, currentSettings.sosDelay * 1000);
    }
  }, 3000);
}

function cancelSOS() {
  // Clear timeout and hide loading screen
  if (sosTimeout) {
    clearTimeout(sosTimeout);
    sosTimeout = null;
  }
  elements.sosLoading.setAttribute('aria-hidden', 'true');
}

// Display the emergency information card
function renderEmergencyCard() {
  // Show user's personal details
  elements.displayName.textContent = currentData.name || 'Name not set';
  elements.displayBloodType.textContent = currentData.bloodType || 'Blood type not set';
  elements.displayAllergies.textContent = currentData.allergies || 'No allergies listed';
  elements.displayMedications.textContent = currentData.medications || 'No medications listed';
  elements.displayConditions.textContent = currentData.medicalConditions || 'No conditions listed';
  elements.displayOrganDonor.textContent = currentData.organDonor ? 'Organ donor' : 'Not an organ donor';
  elements.displayEmergencyInstructions.textContent = currentData.emergencyInstructions || 'No emergency instructions';

  // Show/hide rows based on content
  elements.organDonorRow.style.display = currentData.organDonor ? 'block' : 'none';
  elements.emergencyInstructionsRow.style.display = currentData.emergencyInstructions ? 'block' : 'none';

  // Build the contacts list
  elements.contactsList.innerHTML = '';
  currentData.contacts.forEach((contact, index) => {
    const contactDiv = document.createElement('div');
    contactDiv.className = 'contact-item';
    contactDiv.innerHTML = `
      <div>
        <div class="contact-name">${contact.name || 'Unnamed'}</div>
        <div class="contact-phone">${contact.phone || 'No phone'}</div>
        ${contact.primary ? '<div class="contact-primary">PRIMARY</div>' : ''}
      </div>
      <button class="secondary-btn call-btn" data-phone="${contact.phone}" data-index="${index}">
        📞 Call
      </button>
    `;
    elements.contactsList.appendChild(contactDiv);
  });

  // Set up the primary contact button
  const primaryContact = currentData.contacts.find(c => c.primary);
  if (primaryContact && primaryContact.phone) {
    elements.callPrimaryBtn.disabled = false;
    elements.callPrimaryBtn.onclick = () => {
      window.location.href = `tel:${formatPhoneForTel(primaryContact.phone)}`;
    };
  } else {
    elements.callPrimaryBtn.disabled = true;
  }

  // Configure the "call all" button
  elements.callAllBtn.disabled = currentData.contacts.length === 0;
  elements.callAllBtn.onclick = () => {
    if (currentData.contacts.length === 1) {
      const contact = currentData.contacts[0];
      window.location.href = `tel:${formatPhoneForTel(contact.phone)}`;
    } else {
      // Confirm before attempting multiple calls
      const calls = currentData.contacts.map(c => `tel:${formatPhoneForTel(c.phone)}`);
      let index = 0;
      const makeCall = () => {
        if (index < calls.length) {
          window.location.href = calls[index];
          index++;
          // Note: Browsers may limit rapid successive calls
        }
      };
      if (confirm(`Call all ${currentData.contacts.length} contacts? (Note: browsers may limit multiple calls)`)) {
        makeCall();
      }
    }
  };

  // Wire up individual contact call buttons
  document.querySelectorAll('.contact-item .call-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const phone = btn.dataset.phone;
      if (phone) {
        window.location.href = `tel:${formatPhoneForTel(phone)}`;
      }
    });
  });
}

// Edit Form Rendering
function renderEditForm() {
  elements.nameInput.value = currentData.name;
  elements.bloodTypeSelect.value = currentData.bloodType;
  elements.allergiesTextarea.value = currentData.allergies;
  elements.medicationsTextarea.value = currentData.medications;
  elements.conditionsTextarea.value = currentData.medicalConditions;
  elements.organDonorCheckbox.checked = currentData.organDonor;
  elements.emergencyInstructionsTextarea.value = currentData.emergencyInstructions;

  // Contacts
  elements.contactsEditor.innerHTML = '';
  currentData.contacts.forEach((contact, index) => {
    addContactEditor(contact, index);
  });

  if (currentData.contacts.length === 0) {
    addContactEditor();
  }
}

function addContactEditor(contact = { name: '', phone: '', primary: false }, index = null) {
  const contactDiv = document.createElement('div');
  contactDiv.className = 'contact-editor-item';
  contactDiv.innerHTML = `
    <div class="contact-inputs">
      <input type="text" placeholder="Contact name" value="${contact.name || ''}" data-field="name" data-index="${index !== null ? index : 'new'}">
      <input type="tel" placeholder="Phone number" value="${contact.phone || ''}" data-field="phone" data-index="${index !== null ? index : 'new'}">
    </div>
    <label class="primary-checkbox">
      <input type="checkbox" ${contact.primary ? 'checked' : ''} data-field="primary" data-index="${index !== null ? index : 'new'}">
      Mark as primary contact
    </label>
    ${index !== null ? `<button type="button" class="remove-contact-btn" data-index="${index}">Remove</button>` : ''}
  `;

  // Remove button
  const removeBtn = contactDiv.querySelector('.remove-contact-btn');
  if (removeBtn) {
    removeBtn.addEventListener('click', () => {
      contactDiv.remove();
    });
  }

  elements.contactsEditor.appendChild(contactDiv);
}

// Settings
function renderSettings() {
  elements.sosAutocallToggle.checked = currentSettings.sosAutocall;
  elements.flashlightToggle.checked = currentSettings.flashlightEnabled;
  elements.shakeOpenToggle.checked = currentSettings.shakeOpen;
  elements.shakeFlashlightToggle.checked = currentSettings.shakeFlashlight;
  elements.shakeSosToggle.checked = currentSettings.shakeSos;
  elements.sosAudioToggle.checked = currentSettings.sosAudioEnabled;
  elements.darkModeToggle.checked = currentSettings.darkMode;
  elements.sosDelayInput.value = currentSettings.sosDelay;
  elements.fallbackNumberInput.value = currentSettings.fallbackNumber;

  // Apply dark mode
  applyTheme();
}

function saveSettings() {
  currentSettings.sosAutocall = elements.sosAutocallToggle.checked;
  currentSettings.flashlightEnabled = elements.flashlightToggle.checked;
  currentSettings.shakeOpen = elements.shakeOpenToggle.checked;
  currentSettings.shakeFlashlight = elements.shakeFlashlightToggle.checked;
  currentSettings.shakeSos = elements.shakeSosToggle.checked;
  currentSettings.sosAudioEnabled = elements.sosAudioToggle.checked;
  currentSettings.darkMode = elements.darkModeToggle.checked;
  currentSettings.sosDelay = parseInt(elements.sosDelayInput.value) || DEFAULT_SOS_DELAY;
  currentSettings.fallbackNumber = elements.fallbackNumberInput.value || DEFAULT_FALLBACK_NUMBER;

  saveToStorage();
  applyTheme();

  // Update shake detection based on settings
  if (currentSettings.shakeOpen || currentSettings.shakeFlashlight || currentSettings.shakeSos) {
    startShakeDetection();
  } else {
    stopShakeDetection();
  }
}

function applyTheme() {
  if (currentSettings.darkMode) {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

// Import/Export
function exportData() {
  const data = {
    data: currentData,
    settings: currentSettings,
    exportDate: new Date().toISOString()
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `lifesaver-backup-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = event => {
    try {
      const imported = JSON.parse(event.target.result);
      if (imported.data) {
        currentData = { ...defaultData, ...imported.data };
      }
      if (imported.settings) {
        currentSettings = { ...defaultSettings, ...imported.settings };
      }
      saveToStorage();
      renderEmergencyCard();
      renderSettings();
      alert('Your data has been imported successfully!');
    } catch (error) {
      alert('This file doesn\'t look like a valid LifeSaver ID export. Please try again.');
    }
  };
  reader.readAsText(file);
}

// Check and save the user's information
function validateAndSaveForm() {
  const name = elements.nameInput.value.trim();
  const bloodType = elements.bloodTypeSelect.value;
  const allergies = elements.allergiesTextarea.value.trim();
  const medications = elements.medicationsTextarea.value.trim();
  const medicalConditions = elements.conditionsTextarea.value.trim();
  const organDonor = elements.organDonorCheckbox.checked;
  const emergencyInstructions = elements.emergencyInstructionsTextarea.value.trim();

  // Gather all contact information
  const contacts = [];
  let hasPrimary = false;

  document.querySelectorAll('.contact-editor-item').forEach(item => {
    const contactName = item.querySelector('[data-field="name"]').value.trim();
    const contactPhone = item.querySelector('[data-field="phone"]').value.trim();
    const isPrimary = item.querySelector('[data-field="primary"]').checked;

    if (contactName || contactPhone) {
      if (!validatePhoneNumber(contactPhone)) {
        alert(`Please check the phone number for "${contactName}". It doesn't look valid.`);
        return false;
      }

      if (isPrimary && hasPrimary) {
        alert('You can only have one primary contact.');
        return false;
      }

      contacts.push({
        name: contactName,
        phone: contactPhone,
        primary: isPrimary
      });

      if (isPrimary) hasPrimary = true;
    }
  });

  // Update our data and save it
  currentData = {
    name,
    bloodType,
    allergies,
    medications,
    medicalConditions,
    organDonor,
    emergencyInstructions,
    contacts
  };

  saveToStorage();
  renderEmergencyCard();
  showScreen(elements.emergencyCard);
  return true;
}

// Wire up all the user interactions
function setupEventListeners() {
  // Screen navigation
  elements.editBtn.addEventListener('click', () => {
    renderEditForm();
    showScreen(elements.editScreen);
  });

  elements.backToCardBtn.addEventListener('click', () => {
    showScreen(elements.emergencyCard);
  });

  elements.settingsBtn.addEventListener('click', () => {
    renderSettings();
    elements.settingsModal.setAttribute('aria-hidden', 'false');
  });

  elements.closeSettingsBtn.addEventListener('click', () => {
    elements.settingsModal.setAttribute('aria-hidden', 'true');
  });

  // Auto-save settings when changed
  elements.settingsModal.addEventListener('change', saveSettings);

  // Form handling
  elements.saveBtn.addEventListener('click', validateAndSaveForm);

  elements.addContactBtn.addEventListener('click', () => {
    addContactEditor();
  });

  // Emergency instruction templates
  elements.instructionTemplateSelect.addEventListener('change', () => {
    const selectedTemplate = elements.instructionTemplateSelect.value;
    if (selectedTemplate) {
      const currentInstructions = elements.emergencyInstructionsTextarea.value.trim();
      const newInstructions = currentInstructions
        ? currentInstructions + '\n\n' + selectedTemplate
        : selectedTemplate;
      elements.emergencyInstructionsTextarea.value = newInstructions;
      elements.instructionTemplateSelect.value = ''; // Reset select
    }
  });

  // Emergency features
  elements.sosBtn.addEventListener('click', () => {
    triggerSOS();
  });

  elements.cancelSosBtn.addEventListener('click', cancelSOS);

  elements.flashlightBtn.addEventListener('click', toggleFlashlight);

  elements.locationBtn.addEventListener('click', shareLocation);

  elements.qrBtn.addEventListener('click', generateEmergencyQR);

  elements.closeQrBtn.addEventListener('click', () => {
    elements.qrModal.setAttribute('aria-hidden', 'true');
  });

  elements.downloadQrBtn.addEventListener('click', downloadQRCode);

  elements.shareQrBtn.addEventListener('click', shareQRCode);

  // Data management
  elements.exportBtn.addEventListener('click', exportData);

  elements.importBtn.addEventListener('click', () => {
    elements.importFileInput.click();
  });

  elements.importFileInput.addEventListener('change', event => {
    const file = event.target.files[0];
    if (file) {
      importData(file);
    }
  });

  // Keyboard shortcuts for accessibility
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!elements.settingsModal.getAttribute('aria-hidden')) {
        elements.settingsModal.setAttribute('aria-hidden', 'true');
      } else if (elements.editScreen.classList.contains('active')) {
        showScreen(elements.emergencyCard);
      }
    }
  });

  // Handle PWA shortcut URLs
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('view') === 'card') {
    showScreen(elements.emergencyCard);
  }
}

// Get everything ready when the page loads
function init() {
  loadFromStorage();
  renderEmergencyCard();
  setupEventListeners();
  registerServiceWorker();
  handleInstallPrompt();
  applyTheme();

  // Enable shake gestures if configured
  if (currentSettings.shakeOpen || currentSettings.shakeFlashlight || currentSettings.shakeSos) {
    startShakeDetection();
  }

  // Load the emergency sound in advance
  loadSosAudio();
}

// Launch the app
document.addEventListener('DOMContentLoaded', init);