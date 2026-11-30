// 1. Cấu hình Google Sheets API Key & Spreadsheet ID (lấy từ URL /spreadsheets/d/<SPREADSHEET_ID>/edit)
const GOOGLE_SHEETS_API_KEY = "AIzaSyAUTtX0GIUdBENYK7eEgoM7J51f-pPu9pg"; // Dán API Key từ Google Cloud Console
const SPREADSHEET_ID = "1lWMROzPM13e92rbxZGaaOWfGDn5XnHXq275QtG8SCFc";      // Dán ID file Google Sheets
const SHEET_NAME = "Rooms";
const ACCOUNTS_SHEET_NAME = "accounts";

// 2. Tùy chọn: Web App URL của Google Apps Script để ghi cập nhật ngược lên Sheet
const APPS_SCRIPT_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyXbTwOfcIuahowh85h6OTH6TDq08CvL8Kyw-3J6ytEzS6fwzyvo7iYYz5Rc591Qm2b/exec";

const AUTO_SYNC_INTERVAL_MS = 8000; // Tự động đổ lại dữ liệu mỗi 8 giây
const AUTH_STORAGE_KEY = "roomstatus_current_user";

// Tài khoản dự phòng nếu chưa lấy được tab accounts từ Google Sheets API
const FALLBACK_ACCOUNTS = [
      { id: "admin", pwd: "admin@123", name: "Nguyễn Nhựt Linh", regency: "Admin" }
];

const ROOM_STATUS_MAP = {
      VC: {
            label: "Trống - Sạch",
            icon: "check_circle",
            badgeClass: "bg-success text-white",
            borderClass: "border-success",
            defaultNote: "Sẵn sàng đón khách",
            requireNote: false,
            quickNotes: ["Sẵn sàng đón khách", "Đã kiểm tra minibar & tiện nghi"]
      },
      VD: {
            label: "Trống - Bẩn",
            icon: "cleaning_services",
            badgeClass: "bg-danger text-white",
            borderClass: "border-danger",
            defaultNote: "Khách vừa trả phòng, chờ dọn",
            requireNote: false,
            quickNotes: ["Khách vừa trả phòng, chờ dọn", "Cần thay toàn bộ ga gối"]
      },
      CI: {
            label: "Đang dọn dẹp",
            icon: "mop",
            badgeClass: "bg-info text-dark",
            borderClass: "border-info",
            defaultNote: "Đang tiến hành dọn phòng",
            requireNote: false,
            quickNotes: ["Đang tiến hành dọn phòng", "Đang dọn phòng có khách lưu trú"]
      },
      OC: {
            label: "Có khách - Sạch",
            icon: "person",
            badgeClass: "bg-primary text-white",
            borderClass: "border-primary",
            defaultNote: "Khách đang lưu trú",
            requireNote: false,
            quickNotes: ["Khách đang lưu trú", "Khách đã nhận phòng", "Đã dọn vệ sinh hoàn tất"]
      },
      OD: {
            label: "Có khách - Bẩn",
            icon: "room_service",
            badgeClass: "bg-warning text-dark",
            borderClass: "border-warning",
            defaultNote: "Khách yêu cầu dọn phòng trong ngày",
            requireNote: true,
            quickNotes: ["Khách yêu cầu dọn phòng trong ngày", "Cần bổ sung khăn & nước suối", "Khách hẹn dọn sau 14h"]
      },
      DND: {
            label: "Không làm phiền",
            icon: "do_not_disturb_on",
            badgeClass: "bg-dark text-white",
            borderClass: "border-dark",
            defaultNote: "Khách treo biển DND, không làm phiền",
            requireNote: true,
            quickNotes: ["Khách treo biển DND, không làm phiền", "Khách nghỉ ngơi, liên hệ lại sau"]
      },
      OOO: {
            label: "Bảo trì / Hỏng",
            icon: "build",
            badgeClass: "bg-secondary text-white",
            borderClass: "border-secondary",
            defaultNote: "Tạm ngưng phục vụ để bảo trì kỹ thuật",
            requireNote: true,
            quickNotes: ["Hỏng điều hòa, chờ kỹ thuật", "Sự cố nước nóng / vòi sen", "Bảo trì thiết bị điện"]
      }
};

const ALL_DEFAULT_NOTES = new Set(
      Object.values(ROOM_STATUS_MAP).map(cfg => cfg.defaultNote.toLowerCase())
);

const SAMPLE_ROOMS = [
      { id: "R102", roomNumber: "102", floor: "1", type: "Family", status: "VC", note: "Sẵn sàng đón khách", updatedAt: "30/11/2026 22:00" },
      { id: "R103", roomNumber: "103", floor: "1", type: "Double", status: "VC", note: "Sẵn sàng đón khách", updatedAt: "30/11/2026 22:00" },
      { id: "R105", roomNumber: "105", floor: "1", type: "Triple", status: "VC", note: "Sẵn sàng đón khách", updatedAt: "30/11/2026 22:00" },
      { id: "WSB1", roomNumber: "WSB1", floor: "1", type: "Family", status: "VC", note: "Sẵn sàng đón khách", updatedAt: "30/11/2026 22:00" }
];

let state = {
      currentUser: null,
      role: "reception",
      viewMode: "grid",
      roomType: "ALL",
      rooms: [...SAMPLE_ROOMS],
      headers: ["id", "roomNumber", "floor", "type", "status", "note", "updatedAt"],
      modalInstance: null,
      importModalInstance: null,
      isSyncing: false,
      syncTimerId: null
};

document.addEventListener("DOMContentLoaded", () => {
      state.modalInstance = new bootstrap.Modal(document.getElementById("updateModal"));
      state.importModalInstance = new bootstrap.Modal(document.getElementById("importModal"));

      renderFloatingLegend();
      populateStatusSelect();

      const savedUser = sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (savedUser) {
            try {
                  const parsed = JSON.parse(savedUser);
                  if (parsed && parsed.id) {
                        activateAuthenticatedSession(parsed, false);
                        return;
                  }
            } catch (_) {
                  sessionStorage.removeItem(AUTH_STORAGE_KEY);
            }
      }

      showLoginScreen();
});

function showLoginScreen() {
      stopAutoSync();
      document.getElementById("loginSection").classList.remove("d-none");
      document.getElementById("mainAppSection").classList.add("d-none");
      document.getElementById("navUserSection").classList.add("d-none");
      document.getElementById("floatingLegend").classList.add("d-none");
}

function getCurrentUpdaterLabel() {
      if (!state.currentUser) {
            return state.role === "reception" ? "Lễ tân" : "Buồng phòng";
      }
      const displayName = state.currentUser.name || state.currentUser.id;
      const regency = state.currentUser.regency ? ` (${state.currentUser.regency})` : "";
      return `${displayName}${regency}`;
}

async function fetchAccountsFromSheet() {
      if (!GOOGLE_SHEETS_API_KEY || !SPREADSHEET_ID) {
            return FALLBACK_ACCOUNTS;
      }

      const range = encodeURIComponent(`${ACCOUNTS_SHEET_NAME}!A1:Z500`);
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${range}?key=${encodeURIComponent(GOOGLE_SHEETS_API_KEY)}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
            throw new Error(data.error?.message || "Không đọc được tab accounts");
      }

      const rows = data.values || [];
      if (rows.length <= 1) return [];

      const headers = rows[0].map(h => String(h || "").trim().toLowerCase());
      const idIdx = headers.indexOf("id");
      const pwdIdx = headers.indexOf("pwd");
      const nameIdx = headers.indexOf("name");
      const regencyIdx = headers.indexOf("regency");

      return rows
            .slice(1)
            .filter(r => r.some(cell => String(cell || "").trim() !== ""))
            .map(r => {
                  const id = String(r[idIdx >= 0 ? idIdx : 0] ?? "").trim();
                  const pwd = String(r[pwdIdx >= 0 ? pwdIdx : 1] ?? "").trim();
                  const rawName = String(r[nameIdx >= 0 ? nameIdx : 2] ?? "").trim();
                  const regency = String(r[regencyIdx >= 0 ? regencyIdx : 3] ?? "").trim() || "Staff";
                  return {
                        id,
                        pwd,
                        name: rawName || id,
                        regency
                  };
            })
            .filter(acc => acc.id !== "");
}

async function handleLogin(e) {
      e.preventDefault();
      const idInput = document.getElementById("loginIdInput").value.trim();
      const pwdInput = document.getElementById("loginPwdInput").value;
      const errorEl = document.getElementById("loginErrorAlert");
      const submitBtn = document.getElementById("btnLoginSubmit");

      errorEl.classList.add("d-none");
      submitBtn.disabled = true;

      try {
            let accounts = [];
            try {
                  accounts = await fetchAccountsFromSheet();
            } catch (sheetErr) {
                  // Dự phòng tài khoản admin nếu chưa mở quyền đọc API cho tab accounts
                  accounts = [...FALLBACK_ACCOUNTS];
            }

            const matched = accounts.find(
                  acc => acc.id.toLowerCase() === idInput.toLowerCase() && acc.pwd === pwdInput
            );

            if (!matched) {
                  errorEl.textContent = "Sai tài khoản (id) hoặc mật khẩu (pwd). Vui lòng kiểm tra lại.";
                  errorEl.classList.remove("d-none");
                  return;
            }

            const userSession = {
                  id: matched.id,
                  name: matched.name || matched.id,
                  regency: matched.regency || "Staff"
            };

            sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userSession));
            document.getElementById("loginPwdInput").value = "";
            activateAuthenticatedSession(userSession, true);
      } finally {
            submitBtn.disabled = false;
      }
}


function hideLoginBanner() {
      const banner = document.getElementById("loginToastBanner");
      banner.classList.add("d-none");
      banner.classList.remove("d-flex");
}

function logoutUser() {
      state.currentUser = null;
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      hideLoginBanner();
      document.getElementById("loginIdInput").value = "";
      document.getElementById("loginPwdInput").value = "";
      document.getElementById("loginErrorAlert").classList.add("d-none");
      showLoginScreen();
}

function startAutoSync() {
      stopAutoSync();
      state.syncTimerId = setInterval(() => {
            if (state.currentUser) {
                  autoLoadRooms(false);
            }
      }, AUTO_SYNC_INTERVAL_MS);
}

function stopAutoSync() {
      if (state.syncTimerId) {
            clearInterval(state.syncTimerId);
            state.syncTimerId = null;
      }
}

function normalizeRowByHeaders(headers, rowValues) {
      const raw = {};
      headers.forEach((h, idx) => {
            const key = String(h || "").trim();
            if (key) raw[key] = rowValues[idx] ?? "";
      });

      const updatedVal = raw.updatedAt ?? raw.updateAt ?? raw.updated_at ?? "";
      return {
            ...raw,
            id: String(raw.id || raw.roomNumber || "").trim(),
            roomNumber: String(raw.roomNumber || raw.id || "").trim(),
            floor: String(raw.floor ?? "").trim(),
            type: String(raw.type || "Double").trim(),
            status: String(raw.status || "VC").trim().toUpperCase(),
            note: String(raw.note || "").trim(),
            updatedAt: String(updatedVal).trim()
      };
}

async function autoLoadRooms(showSpin) {
      if (!state.currentUser || state.isSyncing) return;
      state.isSyncing = true;

      const syncEl = document.getElementById("syncStatus");
      const refreshIcon = document.getElementById("refreshIcon");

      if (!GOOGLE_SHEETS_API_KEY || !SPREADSHEET_ID) {
            syncEl.textContent = "Tự động hiển thị dữ liệu mẫu (chưa cấu hình API Key & Spreadsheet ID)";
            renderRooms();
            state.isSyncing = false;
            return;
      }

      if (showSpin && refreshIcon) refreshIcon.classList.add("spin");
      try {
            const range = encodeURIComponent(`${SHEET_NAME}!A1:Z500`);
            const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${range}?key=${encodeURIComponent(GOOGLE_SHEETS_API_KEY)}`;
            const res = await fetch(url, { cache: "no-store" });
            const data = await res.json();

            if (!res.ok) {
                  throw new Error(data.error?.message || "Không đọc được Google Sheets API");
            }

            const values = data.values || [];
            if (values.length > 1) {
                  state.headers = values[0].map(h => String(h || "").trim());
                  state.rooms = values
                        .slice(1)
                        .filter(r => r.some(cell => String(cell || "").trim() !== ""))
                        .map(r => normalizeRowByHeaders(state.headers, r));
            } else {
                  state.rooms = [];
            }

            syncEl.textContent = `Tự động đồng bộ ${state.rooms.length} phòng lúc ${new Date().toLocaleTimeString("vi-VN")}`;
            renderRooms();
      } catch (err) {
            syncEl.textContent = `Lỗi tự động tải Sheet: ${err.message}`;
      } finally {
            if (showSpin && refreshIcon) refreshIcon.classList.remove("spin");
            state.isSyncing = false;
      }
}

function loadRooms(showSpin) {
      return autoLoadRooms(showSpin);
}

function openImportModal() {
      const sampleTsv = [
            state.headers.join("\t"),
            "R301\t301\t3\tDouble\tVC\tSẵn sàng đón khách\t30/11/2026 23:50",
            "R302\t302\t3\tFamily\tVC\tSẵn sàng đón khách\t30/11/2026 23:50"
      ].join("\n");
      document.getElementById("importDataTextarea").value = sampleTsv;
      state.importModalInstance.show();
}

async function processRoomImport(e) {
      e.preventDefault();
      const rawText = document.getElementById("importDataTextarea").value.trim();
      const mode = document.getElementById("importModeSelect").value;
      if (!rawText) return;

      let importedRooms = [];

      if (rawText.startsWith("[")) {
            const arr = JSON.parse(rawText);
            importedRooms = arr.map(item =>
                  normalizeRowByHeaders(Object.keys(item), Object.values(item))
            );
      } else {
            const lines = rawText.split(/\r?\n/).filter(l => l.trim() !== "");
            const delimiter = lines[0].includes("\t") ? "\t" : ",";
            const firstCols = lines[0].split(delimiter).map(c => c.trim());
            const hasHeader = ["id", "roomnumber", "floor", "type", "status"].includes(firstCols[0].toLowerCase());
            const activeHeaders = hasHeader ? firstCols : state.headers;
            const dataLines = hasHeader ? lines.slice(1) : lines;

            importedRooms = dataLines.map(line => {
                  const cols = line.split(delimiter).map(c => c.trim());
                  return normalizeRowByHeaders(activeHeaders, cols);
            });
      }

      if (mode === "replace") {
            state.rooms = importedRooms;
      } else {
            const mapById = new Map(state.rooms.map(r => [r.id, r]));
            importedRooms.forEach(r => mapById.set(r.id, { ...(mapById.get(r.id) || {}), ...r }));
            state.rooms = Array.from(mapById.values());
      }

      if (APPS_SCRIPT_WEB_APP_URL) {
            try {
                  await fetch(APPS_SCRIPT_WEB_APP_URL, {
                        method: "POST",
                        mode: "no-cors",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                              action: "importRooms",
                              mode,
                              rooms: importedRooms,
                              updatedBy: getCurrentUpdaterLabel()
                        })
                  });
            } catch (err) {
                  console.error("Lỗi đẩy dữ liệu lên Apps Script:", err);
            }
      }

      const tsvOutput = [
            state.headers.join("\t"),
            ...state.rooms.map(r => state.headers.map(h => r[h] ?? r.updatedAt ?? "").join("\t"))
      ].join("\n");

      navigator.clipboard?.writeText(tsvOutput).catch(() => { });
      document.getElementById("syncStatus").textContent =
            `Đã đổ tự động ${importedRooms.length} phòng & copy sẵn TSV`;
      renderRooms();
      state.importModalInstance.hide();
}

function renderFloatingLegend() {
      const legendBody = document.getElementById("legendBody");
      legendBody.innerHTML = Object.entries(ROOM_STATUS_MAP).map(([code, cfg]) => `
    <div class="d-flex align-items-center justify-content-between py-1 px-1 border-bottom border-light">
      <span class="badge rounded-pill d-inline-flex align-items-center gap-1 ${cfg.badgeClass}">
        <span class="material-symbols-rounded" style="font-size: 15px;">${cfg.icon}</span>
        <span>${code}</span>
      </span>
      <span class="small text-secondary text-end">${cfg.label}</span>
    </div>
  `).join("");
}

function toggleLegendBody() {
      const body = document.getElementById("legendBody");
      const icon = document.getElementById("legendToggleIcon");
      const isHidden = body.classList.toggle("d-none");
      icon.textContent = isHidden ? "expand_less" : "expand_more";
}

function populateStatusSelect() {
      const select = document.getElementById("editStatusSelect");
      select.innerHTML = Object.entries(ROOM_STATUS_MAP).map(([code, cfg]) =>
            `<option value="${code}">${code} — ${cfg.label}</option>`
      ).join("");
}

function isAdminRegency(regency) {
      return String(regency || "").trim().toLowerCase() === "admin";
}

function resolveRoleFromRegency(regency) {
      const r = String(regency || "").trim().toLowerCase();
      if (r.includes("housekeeping") || r.includes("buồng")) {
            return "housekeeping";
      }
      return "reception";
}

function activateAuthenticatedSession(userSession, showSuccessMessage) {
      state.currentUser = userSession;

      document.getElementById("loginSection").classList.add("d-none");
      document.getElementById("mainAppSection").classList.remove("d-none");
      document.getElementById("floatingLegend").classList.remove("d-none");

      const navUser = document.getElementById("navUserSection");
      navUser.classList.remove("d-none");
      navUser.classList.add("d-flex");

      document.getElementById("navUserName").textContent = userSession.name;
      document.getElementById("navUserRegency").textContent = userSession.regency;

      const roleSwitcher = document.getElementById("roleSwitcherGroup");
      const canSwitchRole = isAdminRegency(userSession.regency);
      roleSwitcher.classList.toggle("d-none", !canSwitchRole);

      const initialRole = resolveRoleFromRegency(userSession.regency);
      setRole(initialRole);

      if (showSuccessMessage) {
            const banner = document.getElementById("loginToastBanner");
            const bannerText = document.getElementById("loginToastText");
            bannerText.textContent = `Đăng nhập thành công! Xin chào ${userSession.name} (${userSession.regency}).`;
            banner.classList.remove("d-none");
            banner.classList.add("d-flex");
      }

      autoLoadRooms(false);
      startAutoSync();
}

function setRole(role) {
      const currentRegency = state.currentUser?.regency || "";
      if (state.currentUser && !isAdminRegency(currentRegency)) {
            role = resolveRoleFromRegency(currentRegency);
      }

      state.role = role;
      const btnRec = document.getElementById("btnRoleReception");
      const btnHk = document.getElementById("btnRoleHousekeeping");
      const badge = document.getElementById("roleBadge");

      if (role === "reception") {
            btnRec.className = "btn btn-primary btn-sm rounded-start-3 d-inline-flex align-items-center gap-1 text-nowrap";
            btnHk.className = "btn btn-outline-primary btn-sm rounded-end-3 d-inline-flex align-items-center gap-1 text-nowrap";
            badge.className = "badge rounded-pill bg-primary-subtle text-primary px-3 py-2 fw-semibold";
            badge.textContent = "Chế độ: Lễ tân";
      } else {
            btnRec.className = "btn btn-outline-success btn-sm rounded-start-3 d-inline-flex align-items-center gap-1 text-nowrap";
            btnHk.className = "btn btn-success btn-sm rounded-end-3 d-inline-flex align-items-center gap-1 text-nowrap";
            badge.className = "badge rounded-pill bg-success-subtle text-success px-3 py-2 fw-semibold";
            badge.textContent = "Chế độ: Buồng phòng";
      }
      renderRooms();
}

function setViewMode(mode) {
      state.viewMode = mode;
      const btnGrid = document.getElementById("btnViewGrid");
      const btnList = document.getElementById("btnViewList");
      const gridEl = document.getElementById("gridContainer");
      const listEl = document.getElementById("listContainer");

      if (mode === "grid") {
            btnGrid.className = "btn btn-dark btn-sm rounded-start-3 d-flex align-items-center gap-1";
            btnList.className = "btn btn-outline-dark btn-sm rounded-end-3 d-flex align-items-center gap-1";
            gridEl.classList.remove("d-none");
            listEl.classList.add("d-none");
      } else {
            btnList.className = "btn btn-dark btn-sm rounded-end-3 d-flex align-items-center gap-1";
            btnGrid.className = "btn btn-outline-dark btn-sm rounded-start-3 d-flex align-items-center gap-1";
            listEl.classList.remove("d-none");
            gridEl.classList.add("d-none");
      }
      renderRooms();
}

function setRoomTypeFilter(type) {
      state.roomType = type;
      document.querySelectorAll(".room-type-filter").forEach(btn => {
            const active = btn.dataset.type === type;
            btn.classList.toggle("active", active);
            btn.classList.toggle("btn-primary", active);
            btn.classList.toggle("btn-outline-primary", !active);
      });
      renderRooms();
}

function getFilteredRooms() {
      const floor = document.getElementById("floorFilter").value;
      const status = document.getElementById("statusFilter").value;
      const keyword = document.getElementById("searchInput").value.trim().toLowerCase();

      let list = state.rooms.filter(r => {
            const matchType = state.roomType === "ALL" || String(r.type).toLowerCase() === state.roomType.toLowerCase();
            const matchFloor = floor === "ALL" || String(r.floor) === floor;
            const matchStatus = status === "ALL" || r.status === status;
            const matchText = !keyword ||
                  String(r.roomNumber).toLowerCase().includes(keyword) ||
                  String(r.note || "").toLowerCase().includes(keyword) ||
                  String(r.type || "").toLowerCase().includes(keyword);
            return matchType && matchFloor && matchStatus && matchText;
      });

      if (state.role === "housekeeping") {
            const priority = { VD: 1, OD: 2, CI: 3, VC: 4, OC: 5, DND: 6, OOO: 7 };
            list.sort((a, b) => (priority[a.status] || 99) - (priority[b.status] || 99));
      }

      return list;
}

function statusBadgeHtml(code) {
      const cfg = ROOM_STATUS_MAP[code] || { label: code, icon: "help", badgeClass: "bg-secondary text-white" };
      return `
    <span class="badge rounded-pill d-inline-flex align-items-center gap-1 px-2 py-1 ${cfg.badgeClass}">
      <span class="material-symbols-rounded" style="font-size: 16px;">${cfg.icon}</span>
      <span>${code} · ${cfg.label}</span>
    </span>
  `;
}

function quickActionButtonsHtml(room) {
      if (state.role === "reception") {
            if (room.status === "VC") {
                  return `<button class="btn btn-sm btn-primary rounded-3 d-inline-flex align-items-center gap-1" onclick="quickUpdate('${room.id}', 'OC', 'Khách đã nhận phòng')">
        <span class="material-symbols-rounded fs-6">login</span><span>Check-in</span>
      </button>`;
            }
            if (room.status === "OC" || room.status === "OD" || room.status === "DND") {
                  return `<button class="btn btn-sm btn-danger rounded-3 d-inline-flex align-items-center gap-1" onclick="quickUpdate('${room.id}', 'VD', 'Khách vừa trả phòng, chờ dọn')">
        <span class="material-symbols-rounded fs-6">logout</span><span>Check-out</span>
      </button>`;
            }
      } else {
            if (room.status === "VD" || room.status === "OD") {
                  return `<button class="btn btn-sm btn-info text-dark rounded-3 d-inline-flex align-items-center gap-1" onclick="quickUpdate('${room.id}', 'CI', 'Đang tiến hành dọn phòng')">
        <span class="material-symbols-rounded fs-6">mop</span><span>Bắt đầu dọn</span>
      </button>`;
            }
            if (room.status === "CI") {
                  const nextCode = room.note && room.note.toLowerCase().includes("khách") ? "OC" : "VC";
                  return `<button class="btn btn-sm btn-success rounded-3 d-inline-flex align-items-center gap-1" onclick="quickUpdate('${room.id}', '${nextCode}', 'Đã dọn vệ sinh hoàn tất')">
        <span class="material-symbols-rounded fs-6">check_circle</span><span>Xong (${nextCode})</span>
      </button>`;
            }
      }
      return "";
}

function renderRooms() {
      const rooms = getFilteredRooms();
      const gridEl = document.getElementById("gridContainer");
      const tbodyEl = document.getElementById("listTableBody");

      if (rooms.length === 0) {
            gridEl.innerHTML = `<div class="col-12"><div class="alert alert-light border rounded-4 text-center py-4 mb-0">Không tìm thấy phòng phù hợp bộ lọc.</div></div>`;
            tbodyEl.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">Không tìm thấy phòng phù hợp bộ lọc.</td></tr>`;
            return;
      }

      gridEl.innerHTML = rooms.map(room => {
            const cfg = ROOM_STATUS_MAP[room.status] || { borderClass: "border-secondary" };
            return `
      <div class="col-12 col-sm-6 col-md-4 col-xl-3">
        <div class="card room-card h-100 border-0 border-start border-4 ${cfg.borderClass} shadow-sm rounded-4">
          <div class="card-body d-flex flex-column justify-content-between p-3">
            <div>
              <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                <div>
                  <h5 class="fw-bold mb-0">Phòng ${room.roomNumber}</h5>
                  <small class="text-muted">Tầng ${room.floor || "-"} · <strong>${room.type}</strong></small>
                </div>
                ${statusBadgeHtml(room.status)}
              </div>
              <p class="small text-secondary mb-2">${room.note || "Không có ghi chú"}</p>
            </div>
            <div>
              <div class="small text-muted mb-2 d-flex align-items-center gap-1">
                <span class="material-symbols-rounded" style="font-size: 15px;">schedule</span>
                <span>${room.updatedAt || "Vừa cập nhật"}</span>
              </div>
              <div class="d-flex flex-wrap gap-2">
                ${quickActionButtonsHtml(room)}
                <button class="btn btn-sm btn-outline-secondary rounded-3 d-inline-flex align-items-center gap-1" onclick="openEditModal('${room.id}')">
                  <span class="material-symbols-rounded fs-6">edit_note</span>
                  <span>Tùy chỉnh</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
      }).join("");

      tbodyEl.innerHTML = rooms.map(room => `
    <tr>
      <td><strong>Phòng ${room.roomNumber}</strong> <span class="text-muted small">· Tầng ${room.floor || "-"}</span></td>
      <td><span class="badge bg-light text-dark border rounded-pill">${room.type}</span></td>
      <td>${statusBadgeHtml(room.status)}</td>
      <td class="small">${room.note || "-"}</td>
      <td class="small text-muted">${room.updatedAt || "-"}</td>
      <td class="text-end">
        <div class="d-inline-flex flex-wrap justify-content-end gap-1">
          ${quickActionButtonsHtml(room)}
          <button class="btn btn-sm btn-outline-secondary rounded-3" onclick="openEditModal('${room.id}')">Sửa</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function openEditModal(roomId) {
      const room = state.rooms.find(r => r.id === roomId);
      if (!room) return;

      document.getElementById("modalTitle").textContent = `Phòng ${room.roomNumber} (${room.type} · Tầng ${room.floor || "-"})`;
      document.getElementById("editRoomId").value = room.id;
      document.getElementById("editStatusSelect").value = room.status;
      document.getElementById("editUpdatedBy").value = getCurrentUpdaterLabel();
      document.getElementById("editNoteInput").value = room.note || "";
      state.modalInstance.show();
}

async function submitRoomUpdate(e) {
      e.preventDefault();
      const id = document.getElementById("editRoomId").value;
      const status = document.getElementById("editStatusSelect").value;
      const updatedBy = getCurrentUpdaterLabel();
      const note = document.getElementById("editNoteInput").value.trim();

      await applyRoomChange(id, status, note, updatedBy);
      state.modalInstance.hide();
}

async function quickUpdate(id, status, defaultNote) {
      const updatedBy = getCurrentUpdaterLabel();
      await applyRoomChange(id, status, defaultNote, updatedBy);
}

async function applyRoomChange(id, status, note, updatedBy) {
      const timeStr = new Date().toLocaleString("vi-VN", { hour12: false });
      const target = state.rooms.find(r => r.id === id);
      if (target) {
            target.status = status;
            target.note = note;
            target.updatedAt = timeStr;
            renderRooms();
      }

      if (!APPS_SCRIPT_WEB_APP_URL) return;

      try {
            await fetch(APPS_SCRIPT_WEB_APP_URL, {
                  method: "POST",
                  mode: "no-cors",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ id, status, note, updatedBy })
            });
            setTimeout(() => autoLoadRooms(false), 1200);
      } catch (err) {
            console.error("Lỗi ghi cập nhật:", err);
      }
}