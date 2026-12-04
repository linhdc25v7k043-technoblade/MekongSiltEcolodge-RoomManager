// 1. Cấu hình Google Sheets API Key & Spreadsheet ID
const GOOGLE_SHEETS_API_KEY = "AIzaSyAUTtX0GIUdBENYK7eEgoM7J51f-pPu9pg";
const SPREADSHEET_ID = "1lWMROzPM13e92rbxZGaaOWfGDn5XnHXq275QtG8SCFc";
const SHEET_NAME = "Rooms";
const ACCOUNTS_SHEET_NAME = "accounts";
const LOGS_SHEET_NAME = "Logs";

// 2. Web App URL của Google Apps Script
const APPS_SCRIPT_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyXbTwOfcIuahowh85h6OTH6TDq08CvL8Kyw-3J6ytEzS6fwzyvo7iYYz5Rc591Qm2b/exec";

const AUTO_SYNC_INTERVAL_MS = 8000;
const AUTH_STORAGE_KEY = "roomstatus_current_user";
const ROOM_LOGS_STORAGE_KEY = "roomstatus_room_logs";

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
      VCI: {
            label: "Đã dọn - chờ kiểm tra",
            icon: "fact_check",
            badgeClass: "bg-teal text-white",
            borderClass: "border-teal",
            defaultNote: "Đã dọn xong, chờ giám sát / lễ tân kiểm tra",
            requireNote: false,
            quickNotes: ["Đã dọn xong, chờ giám sát / lễ tân kiểm tra", "Đã vệ sinh xong, chờ nghiệm thu phòng"]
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
      HOLD: {
            label: "Giữ phòng",
            icon: "bookmark_added",
            badgeClass: "bg-purple text-white",
            borderClass: "border-purple",
            defaultNote: "Đang giữ phòng cho khách đặt trước",
            requireNote: true,
            quickNotes: ["Đang giữ phòng cho khách đặt trước", "Giữ phòng đoàn / khách VIP sắp nhận", "Giữ phòng chờ khách xác nhận"]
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
      { id: "R103", roomNumber: "103", floor: "1", type: "Double", status: "VCI", note: "Đã dọn xong, chờ giám sát / lễ tân kiểm tra", updatedAt: "30/11/2026 22:00" },
      { id: "R105", roomNumber: "105", floor: "1", type: "Triple", status: "HOLD", note: "Đang giữ phòng cho khách đặt trước", updatedAt: "30/11/2026 22:00" },
      { id: "WSB1", roomNumber: "WSB1", floor: "1", type: "Family", status: "VC", note: "Sẵn sàng đón khách", updatedAt: "30/11/2026 22:00" }
];

let state = {
      currentUser: null,
      workspaceView: "rooms",
      role: "reception",
      viewMode: "grid",
      roomType: "ALL",
      rooms: [...SAMPLE_ROOMS],
      accounts: [...FALLBACK_ACCOUNTS],
      roomLogs: {},
      sheetLogsRaw: [],
      activeLogRoomId: null,
      headers: ["id", "roomNumber", "floor", "type", "status", "note", "updatedAt"],
      modalInstance: null,
      importModalInstance: null,
      logModalInstance: null,
      isSyncing: false,
      syncTimerId: null
};

document.addEventListener("DOMContentLoaded", () => {
      state.modalInstance = new bootstrap.Modal(document.getElementById("updateModal"));
      state.importModalInstance = new bootstrap.Modal(document.getElementById("importModal"));
      state.logModalInstance = new bootstrap.Modal(document.getElementById("roomLogModal"));

      loadRoomLogsFromStorage();
      seedInitialLogsFromRooms();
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

function loadRoomLogsFromStorage() {
      try {
            const raw = sessionStorage.getItem(ROOM_LOGS_STORAGE_KEY);
            if (raw) {
                  const parsed = JSON.parse(raw);
                  if (parsed && typeof parsed === "object") {
                        state.roomLogs = parsed;
                  }
            }
      } catch (_) {
            state.roomLogs = {};
      }
}

function saveRoomLogsToStorage() {
      try {
            sessionStorage.setItem(ROOM_LOGS_STORAGE_KEY, JSON.stringify(state.roomLogs));
      } catch (_) { }
}

function appendRoomLog(roomId, entry) {
      if (!roomId) return;
      if (!Array.isArray(state.roomLogs[roomId])) {
            state.roomLogs[roomId] = [];
      }
      state.roomLogs[roomId].unshift({
            time: entry.time || new Date().toLocaleString("vi-VN", { hour12: false }),
            oldStatus: entry.oldStatus || "",
            status: entry.status || "VC",
            note: entry.note || "",
            updatedBy: entry.updatedBy || getCurrentUpdaterLabel()
      });
      saveRoomLogsToStorage();
      if (state.activeLogRoomId === roomId) {
            populateLogUpdaterFilter(roomId);
            renderRoomLogs();
      }
}

function seedInitialLogsFromRooms() {
      state.rooms.forEach(room => {
            if (!room.id) return;
            if (!Array.isArray(state.roomLogs[room.id]) || state.roomLogs[room.id].length === 0) {
                  state.roomLogs[room.id] = [{
                        time: room.updatedAt || new Date().toLocaleString("vi-VN", { hour12: false }),
                        oldStatus: "",
                        status: room.status || "VC",
                        note: room.note || "Trạng thái hiện tại trên bảng phòng",
                        updatedBy: "Hệ thống / Sheet"
                  }];
            }
      });
      saveRoomLogsToStorage();
}

// Tải toàn bộ lịch sử từ tab Logs trên Google Sheets (từ trước đến giờ)
async function fetchAllLogsFromSheet() {
      if (!GOOGLE_SHEETS_API_KEY || !SPREADSHEET_ID) {
            return [];
      }

      const range = encodeURIComponent(`${LOGS_SHEET_NAME}!A1:Z5000`);
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${range}?key=${encodeURIComponent(GOOGLE_SHEETS_API_KEY)}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();

      if (!res.ok) {
            throw new Error(data.error?.message || "Không đọc được tab Logs");
      }

      const rows = data.values || [];
      if (rows.length <= 1) return [];

      const headers = rows[0].map(h => String(h || "").trim().toLowerCase());
      const findCol = (candidates, fallbackIdx) => {
            for (const name of candidates) {
                  const idx = headers.indexOf(name);
                  if (idx >= 0) return idx;
            }
            return fallbackIdx;
      };

      const timeIdx = findCol(["time", "updatedat", "updateat", "timestamp"], 0);
      const roomIdIdx = findCol(["roomid", "id"], -1);
      const roomNumberIdx = findCol(["roomnumber", "room", "phong"], 1);
      const oldStatusIdx = findCol(["oldstatus", "fromstatus"], 2);
      const newStatusIdx = findCol(["newstatus", "status", "tostatus"], 3);
      const updatedByIdx = findCol(["updatedby", "user", "by"], 4);
      const noteIdx = findCol(["note", "ghichu"], 5);

      return rows
            .slice(1)
            .filter(r => r.some(cell => String(cell || "").trim() !== ""))
            .map(r => ({
                  time: String(r[timeIdx] ?? "").trim(),
                  roomId: roomIdIdx >= 0 ? String(r[roomIdIdx] ?? "").trim() : "",
                  roomNumber: String(r[roomNumberIdx] ?? "").trim(),
                  oldStatus: String(r[oldStatusIdx] ?? "").trim().toUpperCase(),
                  status: String(r[newStatusIdx] ?? "").trim().toUpperCase(),
                  updatedBy: String(r[updatedByIdx] ?? "").trim() || "Nhân viên",
                  note: String(r[noteIdx] ?? "").trim()
            }));
}

function getCombinedLogsForRoom(roomId) {
      const room = state.rooms.find(r => r.id === roomId);
      const targetId = String(roomId || "").trim().toLowerCase();
      const targetRoomNum = String(room?.roomNumber || "").trim().toLowerCase();

      // Lấy toàn bộ bản ghi từ tab Logs trên Google Sheets khớp id hoặc roomNumber
      const fromSheet = state.sheetLogsRaw
            .filter(item => {
                  const itemId = String(item.roomId || "").toLowerCase();
                  const itemNum = String(item.roomNumber || "").toLowerCase();
                  return (targetId && (itemId === targetId || itemNum === targetId)) ||
                        (targetRoomNum && (itemNum === targetRoomNum || itemId === targetRoomNum));
            })
            .reverse(); // Đảo ngược để log mới nhất nằm trên cùng

      const localSessionLogs = state.roomLogs[roomId] || [];

      // Gộp log từ Sheet + log mới phát sinh trong phiên hiện tại (tránh trùng lặp)
      const merged = [];
      const seenKeys = new Set();

      [...localSessionLogs, ...fromSheet].forEach(entry => {
            const key = `${entry.time}|${entry.oldStatus || ""}|${entry.status}|${entry.note}|${entry.updatedBy}`;
            if (!seenKeys.has(key)) {
                  seenKeys.add(key);
                  merged.push(entry);
            }
      });

      return merged;
}

async function refreshLogsForActiveRoom() {
      if (!state.activeLogRoomId) return;
      const subtitleEl = document.getElementById("roomLogModalSubtitle");
      subtitleEl.textContent = "Đang tải toàn bộ lịch sử từ tab Logs trên Google Sheets...";
      try {
            state.sheetLogsRaw = await fetchAllLogsFromSheet();
      } catch (err) {
            console.warn("Không tải được tab Logs:", err.message);
      }
      const room = state.rooms.find(r => r.id === state.activeLogRoomId);
      subtitleEl.textContent =
            `Trạng thái hiện tại: ${room?.status || "-"} · ${room?.note || "Không có ghi chú"}`;
      populateLogUpdaterFilter(state.activeLogRoomId);
      renderRoomLogs();
}

async function openRoomLogModal(roomId) {
      const room = state.rooms.find(r => r.id === roomId);
      state.activeLogRoomId = roomId;

      const roomTitle = room
            ? `Toàn bộ Log Phòng ${room.roomNumber} (${room.type} · Tầng ${room.floor || "-"})`
            : `Toàn bộ Log phòng ${roomId}`;
      document.getElementById("roomLogModalTitle").textContent = roomTitle;
      document.getElementById("roomLogModalSubtitle").textContent = "Đang tải toàn bộ lịch sử từ trước đến giờ...";

      resetRoomLogFilters(false);
      renderRoomLogs();
      state.logModalInstance.show();

      await refreshLogsForActiveRoom();
}

function populateLogUpdaterFilter(roomId) {
      const select = document.getElementById("logUpdaterFilter");
      const currentVal = select.value;
      const logs = getCombinedLogsForRoom(roomId);
      const updaters = Array.from(new Set(logs.map(item => item.updatedBy).filter(Boolean)));

      select.innerHTML = `<option value="ALL">Tất cả người cập nhật</option>` +
            updaters.map(u => `<option value="${escapeHtmlAttr(u)}">${escapeHtmlText(u)}</option>`).join("");

      if (updaters.includes(currentVal)) {
            select.value = currentVal;
      }
}

function resetRoomLogFilters(shouldRender = true) {
      document.getElementById("logStatusFilter").value = "ALL";
      document.getElementById("logUpdaterFilter").value = "ALL";
      document.getElementById("logSearchInput").value = "";
      if (shouldRender) renderRoomLogs();
}

function renderRoomLogs() {
      const tbody = document.getElementById("roomLogTableBody");
      const countEl = document.getElementById("roomLogCountText");
      const allLogs = getCombinedLogsForRoom(state.activeLogRoomId);

      const statusFilter = document.getElementById("logStatusFilter").value;
      const updaterFilter = document.getElementById("logUpdaterFilter").value;
      const keyword = document.getElementById("logSearchInput").value.trim().toLowerCase();

      const filtered = allLogs.filter(entry => {
            const matchStatus = statusFilter === "ALL" ||
                  entry.status === statusFilter ||
                  entry.oldStatus === statusFilter;
            const matchUpdater = updaterFilter === "ALL" || entry.updatedBy === updaterFilter;
            const matchText = !keyword ||
                  String(entry.note || "").toLowerCase().includes(keyword) ||
                  String(entry.time || "").toLowerCase().includes(keyword) ||
                  String(entry.updatedBy || "").toLowerCase().includes(keyword);
            return matchStatus && matchUpdater && matchText;
      });

      countEl.textContent = `Hiển thị ${filtered.length} / ${allLogs.length} bản ghi lịch sử từ trước đến giờ`;

      if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="text-center py-3 text-muted">Không có log phù hợp bộ lọc.</td></tr>`;
            return;
      }

      tbody.innerHTML = filtered.map(entry => {
            const transitionHtml = entry.oldStatus && entry.oldStatus !== entry.status
                  ? `<div class="d-inline-flex flex-wrap align-items-center gap-1">
                        ${statusBadgeHtml(entry.oldStatus)}
                        <span class="material-symbols-rounded fs-6 text-muted">arrow_forward</span>
                        ${statusBadgeHtml(entry.status)}
                     </div>`
                  : statusBadgeHtml(entry.status);

            return `
                  <tr>
                        <td class="small text-muted text-nowrap">${escapeHtmlText(entry.time || "-")}</td>
                        <td>${transitionHtml}</td>
                        <td class="small">${escapeHtmlText(entry.note || "-")}</td>
                        <td class="small fw-semibold">${escapeHtmlText(entry.updatedBy || "-")}</td>
                  </tr>
            `;
      }).join("");
}

function escapeHtmlText(str) {
      return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
}

function escapeHtmlAttr(str) {
      return escapeHtmlText(str).replace(/'/g, "&#39;");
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

async function loadAdminAccounts(showFeedback = false) {
      try {
            const list = await fetchAccountsFromSheet();
            state.accounts = list.length ? list : [...FALLBACK_ACCOUNTS];
      } catch (_) {
            if (!state.accounts.length) state.accounts = [...FALLBACK_ACCOUNTS];
      }
      renderAdminAccountsTable();
      if (showFeedback) {
            showAdminAlert(`Đã tải ${state.accounts.length} tài khoản từ tab ${ACCOUNTS_SHEET_NAME}.`);
      }
}

function showAdminAlert(message) {
      const el = document.getElementById("adminActionAlert");
      if (!el) return;
      el.textContent = message;
      el.classList.remove("d-none");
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
                  accounts = [...FALLBACK_ACCOUNTS];
            }

            state.accounts = accounts.length ? accounts : [...FALLBACK_ACCOUNTS];

            const matched = accounts.find(
                  acc => acc.id.toLowerCase() === idInput.toLowerCase() && acc.pwd === pwdInput
            );

            if (!matched) {
                  errorEl.textContent = "Sai tài khoản hoặc mật khẩu. Vui lòng kiểm tra lại.";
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
      state.workspaceView = "rooms";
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
            seedInitialLogsFromRooms();
            renderRooms();
            if (isAdminRegency(state.currentUser?.regency)) renderAdminDashboard();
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

            // Nếu đang ở chế độ Admin, tự động đồng bộ thêm tab Logs để xem lịch sử đầy đủ
            if (isAdminRegency(state.currentUser?.regency)) {
                  try {
                        state.sheetLogsRaw = await fetchAllLogsFromSheet();
                  } catch (_) { }
            }

            seedInitialLogsFromRooms();
            syncEl.textContent = `Tự động đồng bộ ${state.rooms.length} phòng lúc ${new Date().toLocaleTimeString("vi-VN")}`;
            renderRooms();
            if (isAdminRegency(state.currentUser?.regency)) {
                  renderAdminDashboard();
                  if (state.activeLogRoomId) {
                        populateLogUpdaterFilter(state.activeLogRoomId);
                        renderRoomLogs();
                  }
            }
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
      seedInitialLogsFromRooms();
      renderRooms();
      if (isAdminRegency(state.currentUser?.regency)) renderAdminDashboard();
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

function switchWorkspaceView(view) {
      if (view === "admin" && !isAdminRegency(state.currentUser?.regency)) {
            view = "rooms";
      }
      state.workspaceView = view;

      const roomsSec = document.getElementById("roomsWorkspaceSection");
      const adminSec = document.getElementById("adminPanelSection");
      const btnRooms = document.getElementById("btnWsRooms");
      const btnAdmin = document.getElementById("btnWsAdmin");

      if (view === "admin") {
            roomsSec.classList.add("d-none");
            adminSec.classList.remove("d-none");
            btnRooms.className = "btn btn-outline-dark btn-sm rounded-start-3 d-inline-flex align-items-center gap-1 text-nowrap";
            btnAdmin.className = "btn btn-dark btn-sm rounded-end-3 d-inline-flex align-items-center gap-1 text-nowrap";
            renderAdminDashboard();
            loadAdminAccounts(false);
      } else {
            adminSec.classList.add("d-none");
            roomsSec.classList.remove("d-none");
            btnRooms.className = "btn btn-dark btn-sm rounded-start-3 d-inline-flex align-items-center gap-1 text-nowrap";
            btnAdmin.className = "btn btn-outline-dark btn-sm rounded-end-3 d-inline-flex align-items-center gap-1 text-nowrap";
            renderRooms();
      }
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

      const canSwitchRole = isAdminRegency(userSession.regency);
      document.getElementById("roleSwitcherGroup").classList.toggle("d-none", !canSwitchRole);
      document.getElementById("adminWorkspaceGroup").classList.toggle("d-none", !canSwitchRole);

      const initialRole = resolveRoleFromRegency(userSession.regency);
      setRole(initialRole);
      switchWorkspaceView(canSwitchRole ? "admin" : "rooms");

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

function renderAdminDashboard() {
      const statsRow = document.getElementById("adminStatsRow");
      const counts = Object.keys(ROOM_STATUS_MAP).reduce((acc, code) => {
            acc[code] = 0;
            return acc;
      }, {});
      state.rooms.forEach(r => {
            if (counts[r.status] !== undefined) counts[r.status] += 1;
      });

      statsRow.innerHTML = `
            <div class="col-6 col-md-3 col-xl-2">
                  <div class="card border-0 shadow-sm rounded-4 h-100">
                        <div class="card-body py-2 px-3">
                              <div class="small text-muted">Tổng số phòng</div>
                              <div class="fs-4 fw-bold">${state.rooms.length}</div>
                        </div>
                  </div>
            </div>
            ${Object.entries(ROOM_STATUS_MAP).map(([code, cfg]) => `
                  <div class="col-6 col-md-3 col-xl-2">
                        <div class="card border-0 shadow-sm rounded-4 h-100">
                              <div class="card-body py-2 px-3">
                                    <span class="badge rounded-pill ${cfg.badgeClass}" style="font-size: 0.7rem;">${code}</span>
                                    <div class="fs-4 fw-bold mt-1">${counts[code] || 0}</div>
                                    <div class="text-muted" style="font-size: 0.72rem;">${cfg.label}</div>
                              </div>
                        </div>
                  </div>
            `).join("")}
      `;

      const roomsBody = document.getElementById("adminRoomsTableBody");
      roomsBody.innerHTML = state.rooms.map(r => `
            <tr style="cursor: pointer;" onclick="openRoomLogModal('${escapeHtmlAttr(r.id)}')" title="Bấm để xem toàn bộ log của phòng này">
                  <td><strong>${escapeHtmlText(r.id)}</strong> <span class="text-muted small">(#${escapeHtmlText(r.roomNumber)})</span></td>
                  <td>Tầng ${escapeHtmlText(r.floor || "-")}</td>
                  <td><span class="badge bg-light text-dark border rounded-pill">${escapeHtmlText(r.type)}</span></td>
                  <td>${statusBadgeHtml(r.status)}</td>
                  <td class="small">${escapeHtmlText(r.note || "-")}</td>
                  <td class="small text-muted">${escapeHtmlText(r.updatedAt || "-")}</td>
                  <td class="text-end" onclick="event.stopPropagation()">
                        <div class="d-inline-flex gap-1">
                              <button type="button" class="btn btn-sm btn-outline-secondary rounded-3"
                                    onclick="openRoomLogModal('${escapeHtmlAttr(r.id)}')">Xem log</button>
                              <button type="button" class="btn btn-sm btn-outline-primary rounded-3"
                                    onclick="fillAdminRoomForm('${escapeHtmlAttr(r.id)}')">Sửa</button>
                              <button type="button" class="btn btn-sm btn-outline-danger rounded-3"
                                    onclick="deleteAdminRoom('${escapeHtmlAttr(r.id)}')">Xóa</button>
                        </div>
                  </td>
            </tr>
      `).join("");
}

function fillAdminRoomForm(roomId) {
      const r = state.rooms.find(item => item.id === roomId);
      if (!r) return;
      document.getElementById("adminRoomId").value = r.id;
      document.getElementById("adminRoomNumber").value = r.roomNumber;
      document.getElementById("adminRoomFloor").value = r.floor;
      document.getElementById("adminRoomType").value = r.type;
      document.getElementById("adminRoomStatus").value = r.status;
      document.getElementById("adminRoomNote").value = r.note || "";
}

async function saveAdminRoom(e) {
      e.preventDefault();
      const id = document.getElementById("adminRoomId").value.trim();
      const roomNumber = document.getElementById("adminRoomNumber").value.trim();
      const floor = document.getElementById("adminRoomFloor").value.trim();
      const type = document.getElementById("adminRoomType").value;
      const status = document.getElementById("adminRoomStatus").value;
      const note = document.getElementById("adminRoomNote").value.trim() || ROOM_STATUS_MAP[status]?.defaultNote || "";
      const updatedAt = new Date().toLocaleString("vi-VN", { hour12: false });
      const updatedBy = getCurrentUpdaterLabel();

      const roomObj = { id, roomNumber, floor, type, status, note, updatedAt };
      const idx = state.rooms.findIndex(r => r.id.toLowerCase() === id.toLowerCase());
      const oldStatus = idx >= 0 ? state.rooms[idx].status : "";

      if (idx >= 0) {
            state.rooms[idx] = { ...state.rooms[idx], ...roomObj };
      } else {
            state.rooms.push(roomObj);
      }

      appendRoomLog(id, { time: updatedAt, oldStatus, status, note, updatedBy });
      renderRooms();
      renderAdminDashboard();
      showAdminAlert(`Đã lưu phòng ${roomNumber} (${id}) và đồng bộ người cập nhật: ${updatedBy}.`);

      if (APPS_SCRIPT_WEB_APP_URL) {
            try {
                  await fetch(APPS_SCRIPT_WEB_APP_URL, {
                        method: "POST",
                        mode: "no-cors",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "upsertRoom", room: roomObj, updatedBy })
                  });
            } catch (err) {
                  console.error("Lỗi đồng bộ phòng lên Apps Script:", err);
            }
      }
}

async function deleteAdminRoom(roomId) {
      state.rooms = state.rooms.filter(r => r.id !== roomId);
      renderRooms();
      renderAdminDashboard();
      showAdminAlert(`Đã xóa phòng ${roomId} khỏi danh sách hiển thị.`);

      if (APPS_SCRIPT_WEB_APP_URL) {
            try {
                  await fetch(APPS_SCRIPT_WEB_APP_URL, {
                        method: "POST",
                        mode: "no-cors",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "deleteRoom", id: roomId, updatedBy: getCurrentUpdaterLabel() })
                  });
            } catch (err) {
                  console.error("Lỗi xóa phòng trên Apps Script:", err);
            }
      }
}

function renderAdminAccountsTable() {
      const tbody = document.getElementById("adminAccountsTableBody");
      if (!tbody) return;
      tbody.innerHTML = state.accounts.map(acc => `
            <tr>
                  <td><strong>${escapeHtmlText(acc.id)}</strong></td>
                  <td class="font-monospace small">${escapeHtmlText(acc.pwd)}</td>
                  <td>${escapeHtmlText(acc.name || "-")}</td>
                  <td><span class="badge bg-primary-subtle text-primary rounded-pill">${escapeHtmlText(acc.regency)}</span></td>
                  <td class="text-end">
                        <div class="d-inline-flex gap-1">
                              <button type="button" class="btn btn-sm btn-outline-primary rounded-3"
                                    onclick="fillAdminAccountForm('${escapeHtmlAttr(acc.id)}')">Sửa</button>
                              <button type="button" class="btn btn-sm btn-outline-danger rounded-3"
                                    onclick="deleteAdminAccount('${escapeHtmlAttr(acc.id)}')">Xóa</button>
                        </div>
                  </td>
            </tr>
      `).join("");
}

function fillAdminAccountForm(accId) {
      const acc = state.accounts.find(a => a.id === accId);
      if (!acc) return;
      document.getElementById("adminAccId").value = acc.id;
      document.getElementById("adminAccPwd").value = acc.pwd;
      document.getElementById("adminAccName").value = acc.name;
      document.getElementById("adminAccRegency").value = acc.regency;
}

async function saveAdminAccount(e) {
      e.preventDefault();
      const id = document.getElementById("adminAccId").value.trim();
      const pwd = document.getElementById("adminAccPwd").value.trim();
      const name = document.getElementById("adminAccName").value.trim();
      const regency = document.getElementById("adminAccRegency").value;

      const accObj = { id, pwd, name, regency };
      const idx = state.accounts.findIndex(a => a.id.toLowerCase() === id.toLowerCase());
      if (idx >= 0) {
            state.accounts[idx] = accObj;
      } else {
            state.accounts.push(accObj);
      }

      renderAdminAccountsTable();
      showAdminAlert(`Đã lưu tài khoản ${id} (${name} - ${regency}).`);

      if (APPS_SCRIPT_WEB_APP_URL) {
            try {
                  await fetch(APPS_SCRIPT_WEB_APP_URL, {
                        method: "POST",
                        mode: "no-cors",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "upsertAccount", account: accObj, updatedBy: getCurrentUpdaterLabel() })
                  });
            } catch (err) {
                  console.error("Lỗi đồng bộ tài khoản lên Apps Script:", err);
            }
      }
}

async function deleteAdminAccount(accId) {
      if (accId.toLowerCase() === String(state.currentUser?.id || "").toLowerCase()) {
            showAdminAlert("Không thể xóa tài khoản đang đăng nhập.");
            return;
      }
      state.accounts = state.accounts.filter(a => a.id !== accId);
      renderAdminAccountsTable();
      showAdminAlert(`Đã xóa tài khoản ${accId}.`);

      if (APPS_SCRIPT_WEB_APP_URL) {
            try {
                  await fetch(APPS_SCRIPT_WEB_APP_URL, {
                        method: "POST",
                        mode: "no-cors",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "deleteAccount", id: accId, updatedBy: getCurrentUpdaterLabel() })
                  });
            } catch (err) {
                  console.error("Lỗi xóa tài khoản trên Apps Script:", err);
            }
      }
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
            const priority = { VD: 1, OD: 2, CI: 3, VCI: 4, VC: 5, HOLD: 6, OC: 7, DND: 8, OOO: 9 };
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
            if (room.status === "VCI") {
                  return `<button class="btn btn-sm btn-success rounded-3 d-inline-flex align-items-center gap-1" onclick="quickUpdate('${room.id}', 'VC', 'Đã kiểm tra đạt chuẩn, sẵn sàng đón khách')">
        <span class="material-symbols-rounded fs-6">verified</span><span>Duyệt sạch (VC)</span>
      </button>`;
            }
            if (room.status === "VC" || room.status === "HOLD") {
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
                  const isOccupiedRoom = room.note && room.note.toLowerCase().includes("khách");
                  const nextCode = isOccupiedRoom ? "OC" : "VCI";
                  const nextNote = isOccupiedRoom
                        ? "Đã dọn vệ sinh hoàn tất"
                        : "Đã dọn xong, chờ giám sát / lễ tân kiểm tra";
                  return `<button class="btn btn-sm btn-success rounded-3 d-inline-flex align-items-center gap-1" onclick="quickUpdate('${room.id}', '${nextCode}', '${nextNote}')">
        <span class="material-symbols-rounded fs-6">fact_check</span><span>Xong (${nextCode})</span>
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
    <tr style="cursor: pointer;" onclick="openRoomLogModal('${escapeHtmlAttr(room.id)}')" title="Bấm để xem log phòng">
      <td><strong>Phòng ${escapeHtmlText(room.roomNumber)}</strong> <span class="text-muted small">· Tầng ${escapeHtmlText(room.floor || "-")}</span></td>
      <td><span class="badge bg-light text-dark border rounded-pill">${escapeHtmlText(room.type)}</span></td>
      <td>${statusBadgeHtml(room.status)}</td>
      <td class="small">${escapeHtmlText(room.note || "-")}</td>
      <td class="small text-muted">${escapeHtmlText(room.updatedAt || "-")}</td>
      <td class="text-end" onclick="event.stopPropagation()">
        <div class="d-inline-flex flex-wrap justify-content-end gap-1">
          ${quickActionButtonsHtml(room)}
          <button class="btn btn-sm btn-outline-secondary rounded-3" onclick="openEditModal('${escapeHtmlAttr(room.id)}')">Sửa</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function clearModalAlerts() {
      const errEl = document.getElementById("editModalError");
      const warnEl = document.getElementById("editModalWarning");
      errEl.classList.add("d-none");
      errEl.textContent = "";
      warnEl.classList.add("d-none");
      warnEl.textContent = "";
}

function renderQuickNoteChips(statusCode) {
      const container = document.getElementById("quickNoteChips");
      const cfg = ROOM_STATUS_MAP[statusCode];
      if (!container || !cfg || !cfg.quickNotes) {
            if (container) container.innerHTML = "";
            return;
      }

      container.innerHTML = cfg.quickNotes.map(text => `
            <button type="button"
                  class="btn btn-outline-secondary btn-sm rounded-pill py-0 px-2"
                  style="font-size: 0.75rem;"
                  onclick="selectQuickNote('${text.replace(/'/g, "\\'")}')">
                  + ${text}
            </button>
      `).join("");
}

function selectQuickNote(noteText) {
      document.getElementById("editNoteInput").value = noteText;
      clearModalAlerts();
}

function applyDefaultNoteForSelectedStatus() {
      const status = document.getElementById("editStatusSelect").value;
      const cfg = ROOM_STATUS_MAP[status];
      if (cfg) {
            document.getElementById("editNoteInput").value = cfg.defaultNote;
            clearModalAlerts();
      }
}

function handleModalStatusChange() {
      clearModalAlerts();
      const roomId = document.getElementById("editRoomId").value;
      const room = state.rooms.find(r => r.id === roomId);
      const newStatus = document.getElementById("editStatusSelect").value;
      const cfg = ROOM_STATUS_MAP[newStatus];
      const noteInput = document.getElementById("editNoteInput");
      const noteLabel = document.getElementById("editNoteLabel");

      renderQuickNoteChips(newStatus);

      if (cfg) {
            noteLabel.innerHTML = cfg.requireNote
                  ? `Ghi chú <span class="text-danger">*</span> <span class="text-muted fw-normal">(Bắt buộc nêu rõ lý do)</span>`
                  : `Ghi chú`;

            const currentNote = noteInput.value.trim();
            if (!currentNote || ALL_DEFAULT_NOTES.has(currentNote.toLowerCase())) {
                  noteInput.value = cfg.defaultNote;
            }
      }

      if (room) {
            const warnEl = document.getElementById("editModalWarning");
            if (room.status === "VD" && (newStatus === "VC" || newStatus === "VCI")) {
                  warnEl.textContent = `Lưu ý: Phòng đang Trống - Bẩn (VD) chuyển thẳng sang ${newStatus} bỏ qua bước Đang dọn (CI).`;
                  warnEl.classList.remove("d-none");
            } else if ((room.status === "OC" || room.status === "OD" || room.status === "DND") && (newStatus === "VC" || newStatus === "VCI")) {
                  warnEl.textContent = `Lưu ý: Phòng đang có khách chuyển thẳng sang ${newStatus} mà chưa qua bước dọn phòng.`;
                  warnEl.classList.remove("d-none");
            } else if (room.status === "OOO" && (newStatus === "OC" || newStatus === "HOLD")) {
                  warnEl.textContent = "Lưu ý: Phòng đang Bảo trì (OOO), hãy chắc chắn đã khắc phục xong trước khi giữ hoặc nhận khách.";
                  warnEl.classList.remove("d-none");
            } else if ((room.status === "OC" || room.status === "OD" || room.status === "VD") && newStatus === "HOLD") {
                  warnEl.textContent = "Lưu ý: Phòng hiện chưa ở trạng thái Trống - Sạch (VC), cần kiểm tra sẵn sàng trước khi giữ phòng.";
                  warnEl.classList.remove("d-none");
            }
      }
}

function validateRoomUpdate(room, newStatus, note) {
      if (!state.currentUser) {
            return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
      }
      if (!ROOM_STATUS_MAP[newStatus]) {
            return "Trạng thái phòng không hợp lệ.";
      }

      const cfg = ROOM_STATUS_MAP[newStatus];
      const cleanNote = note.trim();

      if (room && room.status === newStatus && (room.note || "").trim() === cleanNote) {
            return "Trạng thái và ghi chú không có thay đổi nào so với hiện tại.";
      }

      if (cfg.requireNote && cleanNote.length < 5) {
            return `Trạng thái "${newStatus} · ${cfg.label}" bắt buộc nhập ghi chú chi tiết (tối thiểu 5 ký tự).`;
      }

      if (cleanNote.length > 200) {
            return "Ghi chú quá dài (tối đa 200 ký tự).";
      }

      return null;
}

function openEditModal(roomId) {
      const room = state.rooms.find(r => r.id === roomId);
      if (!room) return;

      clearModalAlerts();
      document.getElementById("modalTitle").textContent = `Phòng ${room.roomNumber} (${room.type} · Tầng ${room.floor || "-"})`;
      document.getElementById("editRoomId").value = room.id;
      document.getElementById("editStatusSelect").value = room.status;
      document.getElementById("editUpdatedBy").value = getCurrentUpdaterLabel();
      document.getElementById("editNoteInput").value = room.note || ROOM_STATUS_MAP[room.status]?.defaultNote || "";

      const cfg = ROOM_STATUS_MAP[room.status];
      document.getElementById("editNoteLabel").innerHTML = cfg?.requireNote
            ? `Ghi chú <span class="text-danger">*</span> <span class="text-muted fw-normal">(Bắt buộc nêu rõ lý do)</span>`
            : `Ghi chú`;
      renderQuickNoteChips(room.status);

      state.modalInstance.show();
}

async function submitRoomUpdate(e) {
      e.preventDefault();
      clearModalAlerts();

      const id = document.getElementById("editRoomId").value;
      const room = state.rooms.find(r => r.id === id);
      const status = document.getElementById("editStatusSelect").value;
      const updatedBy = getCurrentUpdaterLabel();
      let note = document.getElementById("editNoteInput").value.trim();

      if (!note && ROOM_STATUS_MAP[status]) {
            note = ROOM_STATUS_MAP[status].defaultNote;
      }

      const errorMsg = validateRoomUpdate(room, status, note);
      if (errorMsg) {
            const errEl = document.getElementById("editModalError");
            errEl.textContent = errorMsg;
            errEl.classList.remove("d-none");
            return;
      }

      await applyRoomChange(id, status, note, updatedBy);
      state.modalInstance.hide();
}

async function quickUpdate(id, status, defaultNote) {
      const room = state.rooms.find(r => r.id === id);
      const note = defaultNote || ROOM_STATUS_MAP[status]?.defaultNote || "";
      const errorMsg = validateRoomUpdate(room, status, note);
      if (errorMsg) {
            alert(errorMsg);
            return;
      }

      const updatedBy = getCurrentUpdaterLabel();
      await applyRoomChange(id, status, note, updatedBy);
}

async function applyRoomChange(id, status, note, updatedBy) {
      const timeStr = new Date().toLocaleString("vi-VN", { hour12: false });
      const target = state.rooms.find(r => r.id === id);
      const oldStatus = target ? target.status : "";

      if (target) {
            target.status = status;
            target.note = note;
            target.updatedAt = timeStr;
            appendRoomLog(id, { time: timeStr, oldStatus, status, note, updatedBy });
            renderRooms();
            if (isAdminRegency(state.currentUser?.regency)) renderAdminDashboard();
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