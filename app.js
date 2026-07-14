const API_BASE = "http://localhost:8010";
const app = document.getElementById("app");

async function main() {
  const user = await fetchCurrentUser();
  if (!user) return renderLogin();
  if (!user.roles.includes("admin")) return renderDenied(user);
  renderDashboard(user);
}

// Hàm dùng chung cho MỌI lời gọi API sang Backend — tránh lặp lại
// { credentials: "include" } ở từng chỗ, dễ quên khi thêm API mới sau này.
async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    // "include": bắt buộc để browser gửi kèm session cookie khi gọi sang
    // origin khác (localhost:5500 -> localhost:8010). Thiếu dòng này,
    // cookie không được gửi kèm -> Backend luôn thấy "chưa đăng nhập" dù
    // bạn vừa login thành công, vì nó không nhận ra request nào tới từ ai.
    credentials: "include",
  });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`API lỗi ${res.status} tại ${path}`);
  return res.json();
}

async function fetchCurrentUser() {
  try {
    return await apiGet("/auth/me");
  } catch (err) {
    console.error("Không gọi được /auth/me:", err);
    return null;
  }
}

function renderLogin() {
  app.innerHTML = `
    <div style="text-align:center; margin-top: 60px;">
      <h2>Admin Dashboard Demo</h2>
      <button class="btn" id="loginBtn">Đăng nhập qua SSO</button>
    </div>`;
  document.getElementById("loginBtn").addEventListener("click", () => {
    // window.location.href, KHÔNG dùng fetch(): bước redirect sang Keycloak
    // phải là điều hướng cả trang thật của trình duyệt, vì user cần THẤY và
    // TƯƠNG TÁC với trang login của Keycloak (nhập user/pass) — fetch() chạy
    // ngầm, không hiển thị gì, và trình duyệt cũng chặn fetch theo dõi
    // redirect sang domain khác kiểu này.
    window.location.href = `${API_BASE}/auth/login`;
  });
}

function renderDenied(user) {
  app.innerHTML = `
    <div class="topbar"><h2>Admin Dashboard</h2>
      <button class="btn" id="logoutBtn">Đăng xuất</button></div>
    <div class="denied">Tài khoản <b>${user.email}</b> không có quyền admin.
      Role hiện tại: ${user.roles.join(", ") || "(không có)"}.</div>`;
  bindLogout();
}

async function renderDashboard(user) {
  app.innerHTML = `
    <div class="topbar"><h2>Báo cáo thống kê</h2>
      <span>${user.name || user.email}</span>
      <button class="btn" id="logoutBtn">Đăng xuất</button></div>
    <div class="cards" id="cards"><p>Đang tải...</p></div>`;
  bindLogout();

  try {
    const summary = await apiGet("/api/stats/summary");
    const labels = {
      total_sessions: "Tổng số phiên",
      checked_in_now: "Đang CHECKED_IN",
      need_review: "Cần review",
      checked_out_today: "Đã CHECKED_OUT",
    };
    document.getElementById("cards").innerHTML = Object.entries(summary)
      .map(
        ([key, value]) => `
        <div class="card">
          <div class="num">${value}</div>
          <div>${labels[key] || key}</div>
        </div>`,
      )
      .join("");
  } catch (err) {
    console.error(err);
    document.getElementById("cards").innerHTML =
      `<p>Lỗi tải dữ liệu: ${err.message}</p>`;
  }
}

function bindLogout() {
  document.getElementById("logoutBtn").addEventListener("click", () => {
    window.location.href = `${API_BASE}/auth/logout`;
  });
}

main();
