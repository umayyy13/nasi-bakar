// Nomor WA Penjual (Gunakan format 62 tanpa tanda +)
const WA_NUMBER = "6283820535458";

// Tempel Web App URL dari Google Apps Script di sini
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxxZe532-lUZkP2VK5yExmey4eQ7Qrx0OX3uq3i0VUCiTrHF8Bp2v9Fkic-58X2giTE/exec";

// Data Katalog Nasi Bakar (Tambahkan 'cost' = modal bahan per porsi)
const products = [
  { id: 1, name: "Paket Awal Bulan", price: 15000, cost: 12000, img: "./img/awal.jpeg" },
  { id: 2, name: "Paket Akhir Bulan", price: 12000, cost: 10000, img: "./img/akhir.jpeg" },
  { id: 3, name: "Porsi Normal", price: 10000, cost: 8000, img: "./img/Normal.jpeg" }
];

let cart = {};

function renderProducts() {
  const container = document.getElementById("product-list");
  if (!container) return;

  container.innerHTML = products.map(p => `
    <div class="card">
      <div>
        <img src="${p.img}" alt="${p.name}">
        <h3>${p.name}</h3>
        <p class="price">Rp${p.price.toLocaleString('id-ID')}</p>
      </div>
      <div class="qty-control">
        <button type="button" class="qty-btn" onclick="updateQty(${p.id}, -1)">-</button>
        <span class="qty-val" id="qty-${p.id}">0</span>
        <button type="button" class="qty-btn" onclick="updateQty(${p.id}, 1)">+</button>
      </div>
    </div>
  `).join('');
}

function updateQty(id, change) {
  if (!cart[id]) cart[id] = 0;
  cart[id] += change;
  if (cart[id] < 0) cart[id] = 0;

  const qtyEl = document.getElementById(`qty-${id}`);
  if (qtyEl) qtyEl.innerText = cart[id];
  calculateTotal();
}

function calculateTotal() {
  let total = 0;
  products.forEach(p => {
    if (cart[p.id]) {
      total += cart[p.id] * p.price;
    }
  });
  const grandTotalEl = document.getElementById("grand-total");
  if (grandTotalEl) grandTotalEl.innerText = total.toLocaleString('id-ID');
}

function populatePickupDates() {
  const selectEl = document.getElementById("jadwal-ambil");
  if (!selectEl) return;

  // 1 = Senin, 2 = Selasa, 4 = Kamis
  const targetDays = [1, 2, 4];
  const dayNames = {
    1: "Senin",
    2: "Selasa",
    4: "Kamis"
  };

  const now = new Date();
  const wibDateStr = now.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const [y, m, d] = wibDateStr.split("-").map(Number);
  const baseDate = new Date(y, m - 1, d);

  const options = [];

  targetDays.forEach(targetDay => {
    const currentDay = baseDate.getDay();
    let diff = (targetDay - currentDay + 7) % 7;
    if (diff === 0) diff = 7;

    const pickupDate = new Date(baseDate);
    pickupDate.setDate(baseDate.getDate() + diff);

    const formattedDate = pickupDate.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric"
    });

    options.push({
      dateObj: pickupDate,
      label: `${dayNames[targetDay]}, ${formattedDate}`
    });
  });

  options.sort((a, b) => a.dateObj - b.dateObj);

  selectEl.innerHTML = options
    .map(opt => `<option value="${opt.label}">${opt.label}</option>`)
    .join("");
}

function normalizeWaNumber(rawPhone) {
  let cleaned = String(rawPhone || "").replace(/\D/g, "");
  if (!cleaned) return "";
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1);
  } else if (cleaned.startsWith("8")) {
    cleaned = "62" + cleaned;
  }
  return cleaned;
}

async function sendToWA() {
  const namaEl = document.getElementById("nama");
  const waEl = document.getElementById("wa-pembeli");
  const alamatEl = document.getElementById("Alamat");
  const jadwalEl = document.getElementById("jadwal-ambil");

  const nama = namaEl ? namaEl.value.trim() : "";
  const waPembeli = waEl ? normalizeWaNumber(waEl.value.trim()) : "";
  const Alamat = alamatEl ? alamatEl.value.trim() : "";
  const jadwalAmbil = jadwalEl ? jadwalEl.value : "-";

  const btnKirim = document.getElementById("btn-kirim");

  let itemsText = "";
  let totalOmzet = 0;
  let totalModal = 0;

  products.forEach(p => {
    const qty = cart[p.id] || 0;
    if (qty > 0) {
      const subtotal = qty * p.price;
      const submodal = qty * (p.cost || 0);
      totalOmzet += subtotal;
      totalModal += submodal;
      itemsText += `- ${p.name} (${qty}x) = Rp${subtotal.toLocaleString('id-ID')}\n`;
    }
  });

  if (totalOmzet === 0) {
    alert("Pilih minimal 1 menu nasi bakar terlebih dahulu!");
    return;
  }
  if (!nama) {
    alert("Silakan isi nama kamu terlebih dahulu.");
    return;
  }
  if (!waPembeli) {
    alert("Silakan isi nomor WhatsApp aktif terlebih dahulu.");
    return;
  }

  const totalUntung = totalOmzet - totalModal;

  if (SCRIPT_URL && SCRIPT_URL !== "TEMPEL_WEB_APP_URL_DI_SINI") {
    if (btnKirim) {
      btnKirim.disabled = true;
      btnKirim.innerText = "⏳ Mencatat Pesanan...";
    }

    try {
      await fetch(SCRIPT_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          nama: nama,
          wa_pembeli: waPembeli,
          pesanan: itemsText.trim(),
          omzet: totalOmzet,
          modal: totalModal,
          keuntungan: totalUntung,
          alamat: Alamat || "-",
          jadwal_ambil: jadwalAmbil
        })
      });

      const panel = document.getElementById("finance-panel");
      if (panel && panel.style.display !== "none") {
        setTimeout(loadFinanceToday, 1200);
      }
    } catch (err) {
      console.error("Gagal mencatat keuangan:", err);
    } finally {
      if (btnKirim) {
        btnKirim.disabled = false;
        btnKirim.innerText = "📲 Kirim Pesanan via WhatsApp";
      }
    }
  }

  let text = `Halo, saya mau pesan Nasi Bakar:\n\n`;
  text += itemsText;
  text += `\n*Total: Rp${totalOmzet.toLocaleString('id-ID')}*\n\n`;
  text += `*Nama:* ${nama}\n`;
  text += `*No. WA:* ${waPembeli}\n`;
  text += `*Alamat/pengambilan:* ${Alamat || '-'}\n`;
  text += `*Jadwal pengambilan:* ${jadwalAmbil}\n`;

  const encodedText = encodeURIComponent(text);
  const waUrl = `https://wa.me/${WA_NUMBER}?text=${encodedText}`;

  window.open(waUrl, '_blank');
}

function loadFinanceToday() {
  if (!SCRIPT_URL || SCRIPT_URL === "TEMPEL_WEB_APP_URL_DI_SINI") return;

  const callbackName = "handleFinanceData_" + Date.now();
  const scriptEl = document.createElement("script");

  window[callbackName] = function (data) {
    document.getElementById("stat-transaksi").innerText = `${data.transaksi || 0} Pesanan`;
    document.getElementById("stat-omzet").innerText = `Rp${Number(data.omzet || 0).toLocaleString('id-ID')}`;
    document.getElementById("stat-modal").innerText = `Rp${Number(data.modal || 0).toLocaleString('id-ID')}`;
    document.getElementById("stat-untung").innerText = `Rp${Number(data.untung || 0).toLocaleString('id-ID')}`;

    delete window[callbackName];
    scriptEl.remove();
  };

  scriptEl.onerror = function () {
    console.error("Gagal memuat laporan hari ini.");
    delete window[callbackName];
    scriptEl.remove();
  };

  const separator = SCRIPT_URL.includes("?") ? "&" : "?";
  scriptEl.src = `${SCRIPT_URL}${separator}callback=${callbackName}`;
  document.body.appendChild(scriptEl);
}

function showFinancePanel() {
  const panel = document.getElementById("finance-panel");
  if (!panel) return;
  panel.style.display = "block";
  loadFinanceToday();
}

let headerClicks = 0;
const brandTrigger = document.getElementById("brand-trigger");
if (brandTrigger) {
  brandTrigger.addEventListener("click", () => {
    headerClicks++;
    if (headerClicks >= 3) {
      showFinancePanel();
      headerClicks = 0;
    }
  });
}
if (new URLSearchParams(window.location.search).get("admin") === "1") {
  showFinancePanel();
}

renderProducts();
populatePickupDates();