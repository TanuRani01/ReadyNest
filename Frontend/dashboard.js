const $ = id => document.getElementById(id);
const icons = { Dashboard: 'house', 'Class Schedule': 'calendar-days', Attendance: 'user-check', Resources: 'book-open',
    Assignments: 'file-lines', Notifications: 'bell', Employees: 'users', Projects: 'diagram-project',
    Leave: 'plane-departure', Leaderboard: 'trophy', Enquiries: 'envelope', Profile: 'user', Settings: 'gear', Logout: 'right-from-bracket' };
const kinds = { 'Class Schedule': 'class', Resources: 'resource', Assignments: 'assignment', Notifications: 'notice' };
let data, extra, chart, page = 'Dashboard', filter = 'All';
const blank = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#cbd5e1"/><circle cx="20" cy="15" r="7" fill="#fff"/><path d="M6 40a14 14 0 0128 0" fill="#fff"/></svg>');
const rank = () => extra.board.findIndex(b => b.email === extra.email) + 1;

// Shrinks the chosen picture to a small square before saving
async function shrink(file) {
    const img = await createImageBitmap(file);
    const c = el('canvas');
    c.width = c.height = 160;
    const side = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160);
    return c.toDataURL('image/jpeg', 0.8);
}

function el(tag, text, parent) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    parent?.appendChild(e);
    return e;
}

async function send(url, body = {}) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json();
    if (!res.ok) return alert(out.message || 'Could not save.');
    await load();
}
const save = (action, body) => send(`/api/${action}/save`, body);

async function load() {
    const [a, b] = await Promise.all([fetch('/api/data'), fetch('/api/extra')]);
    if (a.status === 401) return location.replace('login.html');
    if (!a.ok || !b.ok) return alert('The server has a problem. Check the terminal.');
    data = await a.json();
    extra = await b.json();
    draw();
}

function table(heads, rows) {
    const t = el('table', undefined, $('view'));
    const h = el('tr', undefined, el('thead', undefined, t));
    heads.forEach(x => el('th', x, h));
    const body = el('tbody', undefined, t);
    rows.forEach(cells => {
        const tr = el('tr', undefined, body);
        cells.forEach(c => {
            const td = el('td', undefined, tr);
            if (Array.isArray(c)) c.forEach(([label, fn]) => el('button', label, td).onclick = fn);
            else td.textContent = c;
        });
    });
    if (!rows.length) el('p', 'Nothing yet.', $('view'));
}

function form(fields, label, submit) {
    const f = el('form', undefined, $('view'));
    fields.forEach(([name, type, hint, options]) => {
        const i = el(options ? 'select' : 'input', undefined, f);
        i.name = name;
        i.required = true;
        if (options) options.forEach(([value, text]) => el('option', text, i).value = value);
        else { i.type = type; i.placeholder = hint; i.title = hint; }
    });
    el('button', label, f);
    f.onsubmit = e => { e.preventDefault(); submit(Object.fromEntries(new FormData(f))); };
}

const classes = () => extra.items.filter(i => i.kind === 'class');

function drawHome(admin) {
    const days = [...Array(7)].map((_, n) => {
        const d = new Date(extra.today + 'T00:00:00Z');
        d.setUTCDate(d.getUTCDate() - 6 + n);
        return d.toISOString().slice(0, 10);
    });
    const present = days.map(d => data.attendance.filter(a => a.date === d).length);
    const done = data.projects.filter(p => p.status === 'Completed').length;
    const cards = [
        admin ? ['Present today', present[6]] : ['Attendance', Math.round(present.filter(Boolean).length * 100 / 7) + '%'],
        admin ? ['Employees', data.employees.length] : ['Internship XP', done + ' XP'],
        ['Completed Sessions', classes().filter(c => c.date < extra.today).length],
        ['Upcoming Classes', classes().filter(c => c.date >= extra.today).length]
    ];
    $('cards').replaceChildren();
    cards.forEach(([title, value]) => {
        const c = el('div', undefined, $('cards'));
        c.className = 'card';
        el('h3', title, c);
        el('h1', value, c);
    });
    chart?.destroy();
    if (window.Chart) chart = new Chart($('chart'), {
        type: 'line',
        data: { labels: days.map(d => d.slice(5)), datasets: [{ label: admin ? 'Employees present' : 'Present (1 = yes)',
            data: present, borderColor: '#ff7b00', backgroundColor: 'rgba(255,123,0,.2)', fill: true, tension: 0.4 }] },
        options: { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    });
}

function draw() {
    const admin = data.role === 'Admin';
    $('name').textContent = data.name;
    $('role').textContent = data.role;

    $('avatar').src = $('photo').src = extra.profile.photo || blank;
    const hour = new Date().getHours();
    $('greet').textContent = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    $('hello').textContent = data.name;
    $('rank').textContent = admin ? 'Administrator' : (rank() ? 'Rank #' + rank() + ' · ' + extra.board[rank() - 1].xp + ' XP' : data.role);

    $('menu').replaceChildren();
    Object.keys(icons).filter(n => admin || (n !== 'Employees' && n !== 'Enquiries')).forEach(name => {
        const li = el('li', undefined, $('menu'));
        el('i', undefined, li).className = 'fa-solid fa-' + icons[name];
        el('span', name, li);
        if (name === page) li.className = 'active';
        li.onclick = () => go(name);
    });

    const home = page === 'Dashboard';
    $('home').style.display = home ? '' : 'none';
    $('view').replaceChildren();
    el('h2', home ? 'Upcoming Classes' : page, $('view'));

    if (home) {
        drawHome(admin);
        table(['Course', 'Date', 'Details'], classes().filter(c => c.date >= extra.today).map(c => [c.title, c.date, c.detail]));
    } else if (kinds[page]) {
        const kind = kinds[page];
        if (admin) form([['title', 'text', 'Title'], ['detail', 'text', kind === 'class' ? 'Time or meeting link' : 'Details or link'], ['date', 'date', 'Date']],
            'Add', v => send('/api/extra/add', { ...v, kind }));
        if (kind === 'class') ['All', 'Upcoming', 'Completed'].forEach(x => {
            const b = el('button', x, $('view'));
            if (x !== filter) b.className = 'plain';
            b.onclick = () => { filter = x; draw(); };
        });
        const shown = extra.items.filter(i => i.kind === kind && (kind !== 'class' || filter === 'All' || (filter === 'Upcoming') === (i.date >= extra.today)));
        table(['Title', 'Date', 'Details', ''], shown.map(i => [i.title, i.date, i.detail,
            admin ? [['Delete', () => send('/api/extra/delete', { id: String(i.id) })]] : '']));
    } else if (page === 'Leaderboard') {
        table(['Rank', 'Name', 'XP'], extra.board.map((b, n) => [n + 1, b.name, b.xp]));
    } else if (page === 'Employees') {
        table(['Name', 'Email', ''], data.employees.map(e => [e.name, e.email,
            [['Remove', () => confirm('Remove ' + e.name + '?') && save('remove', { email: e.email })]]]));
    } else if (page === 'Projects') {
        if (admin) form([['title', 'text', 'Project title'], ['assignee', '', '', data.employees.map(e => [e.email, e.name])]],
            'Add project', v => save('project', v));
        table(['Project', 'Assigned to', 'Status', ''], data.projects.map(p => [p.title, p.assignee, p.status,
            [['Start', () => save('progress', { id: String(p.id), status: 'In progress' })],
             ['Done', () => save('progress', { id: String(p.id), status: 'Completed' })]]]));
    } else if (page === 'Attendance') {
        if (!admin) el('button', 'Mark present today', $('view')).onclick = () => save('attendance');
        table(['Employee', 'Date'], data.attendance.map(a => [a.email, a.date]));
    } else if (page === 'Leave') {
        if (!admin) form([['from', 'date', 'From'], ['to', 'date', 'To'], ['reason', 'text', 'Reason']], 'Apply', v => save('leave', v));
        table(['Employee', 'From', 'To', 'Reason', 'Status', ''], data.leaves.map(l => [l.email, l.from, l.to, l.reason, l.status,
            admin && l.status === 'Pending' ? ['Approved', 'Rejected'].map(s => [s === 'Approved' ? 'Approve' : 'Reject',
                () => save('decision', { id: String(l.id), status: s })]) : '']));
    } else if (page === 'Enquiries') {
        table(['Type', 'Name', 'Email', 'Message'], data.enquiries.map(q => [q.kind, q.name, q.email, q.message]));
    } else if (page === 'Profile') {
        el('p', data.name + ' | ' + extra.email + ' | ' + data.role, $('view'));
        el('img', undefined, $('view')).src = extra.profile.photo || blank;
        const f = el('form', undefined, $('view'));
        const field = (label, type, value) => {
            el('label', label, f);
            const i = el(type === 'area' ? 'textarea' : 'input', undefined, f);
            if (type !== 'area') i.type = type;
            if (type !== 'file') i.value = value || '';
            return i;
        };
        const file = field('Profile photo', 'file');
        file.accept = 'image/*';
        const name = field('Full name', 'text', data.name);
        name.required = true;
        const phone = field('Phone', 'tel', extra.profile.phone);
        const bio = field('Bio', 'area', extra.profile.bio);
        el('button', 'Save profile', f);
        f.onsubmit = async e => {
            e.preventDefault();
            const photo = file.files[0] ? await shrink(file.files[0]) : extra.profile.photo || '';
            await send('/api/extra/profile', { photo, phone: phone.value, bio: bio.value });
            await send('/api/extra/name', { name: name.value });
        };
    } else {
        el('p', 'Change password', $('view'));
        form([['current', 'password', 'Current password'], ['password', 'password', 'New password']], 'Update password',
            async v => { await send('/api/extra/password', v); });
        el('button', 'Switch dark / light mode', $('view')).onclick = toggleTheme;
    }
}

async function go(name) {
    if (name === 'Logout') {
        if (!confirm('Do you want to logout?')) return;
        await fetch('/api/logout', { method: 'POST' });
        return location.replace('login.html');
    }
    page = name;
    $('search').value = '';
    draw();
}

const themeBtn = document.querySelector('.theme-btn');
function setTheme(dark) {
    document.body.classList.toggle('dark', dark);
    themeBtn.textContent = dark ? '☀️' : '🌙';
    try { localStorage.setItem('dark', dark ? '1' : ''); } catch {}
}
function toggleTheme() { setTheme(!document.body.classList.contains('dark')); }
themeBtn.onclick = toggleTheme;
try { setTheme(!!localStorage.getItem('dark')); } catch {}

document.querySelector('.notification').onclick = () => go('Notifications');
$('join').onclick = () => {
    const link = classes().find(c => c.date >= extra.today && c.detail.startsWith('https://'));
    if (link) window.open(link.detail, '_blank', 'noopener');
    else alert('No live class link has been added yet.');
};
$('search').oninput = function () {
    const q = this.value.toLowerCase();
    document.querySelectorAll('#view tbody tr, #cards .card').forEach(x => {
        x.style.display = x.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
};

load();