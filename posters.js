// ==================== ẢNH CẶP ĐẤU / ĐỘI ĐỂ ĐĂNG ZALO, FACEBOOK ====================
// Chuyển từ trang MLP Tam Điệp, đổi màu và logo theo F30N. Mỗi cặp (hoặc đội) xuất được 2 ảnh 1620×2025:
//   1. Ảnh cổ động "Cùng ra sân ..." (đội: "Mang màu áo ...")
//   2. Ảnh ra mắt: mỗi VĐV là một hình người màu đen có dấu ?, hoặc ảnh thật đã tách nền nếu người dùng bật
// Ảnh VĐV được tách nền ngay trên máy người dùng, không gửi đi đâu.
(function () {
    // Toạ độ vẽ theo khung 1080×1350; ảnh xuất ra gấp S lần (1620×2025): nét trên điện thoại,
    // vẫn dưới mức 2048 điểm ảnh để Zalo / Facebook không phải thu nhỏ nhiều
    const W = 1080, H = 1350, S = 1.5;
    const GENERAL = '__giai__';
    const POSTER = '"Barlow Condensed", "Be Vietnam Pro", "Arial Narrow", Arial, sans-serif';
    const TEXT = '"Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
    // Màu chủ đạo của F30N: xanh ngọc đậm, xanh ngọc sáng, xanh ngọc tối (cùng bảng màu td trong index.html)
    const MAIN = '0,112,114', LIGHT = '0,151,156', NAVY = '0,74,77';
    const LOGO = 'poster-logo.png?v=1'; // logo-30.png thu nhỏ, nền trắng
    // Tên giải, thời gian, địa điểm in trên ảnh: BTC gõ trong cửa sổ tạo ảnh, nhớ trên máy này; để trống thì dùng mặc định
    const FIELDS = {
        title: { label: 'Tên giải', fallback: () => 'F30N Pickleball Cup' },
        // Lấy từ thẻ "Thời gian" ở trang chủ để chỉ phải sửa một nơi
        time: { label: 'Thời gian', fallback: () => {
            const text = (id) => (document.getElementById(id)?.textContent || '').replace(/\s+/g, ' ').trim();
            const start = (text('spec-time-sub').match(/\d{1,2}:\d{2}/) || [''])[0];
            return [text('spec-time-main'), start].filter(Boolean).join(' · ');
        } },
        place: { label: 'Địa điểm', fallback: () => 'Vạn Phúc City Pickleball' }
    };
    const TEXT_KEY = 'f30n_poster_text';
    let typed = {};
    try { typed = JSON.parse(localStorage.getItem(TEXT_KEY)) || {}; } catch (_) {}
    const field = (k) => (typeof typed[k] === 'string' && typed[k]) || FIELDS[k].fallback();
    function setField(k, text) {
        const t = String(text || '').normalize('NFC').replace(/\s+/g, ' ').trim();
        if (t && t !== FIELDS[k].fallback()) typed[k] = t; else delete typed[k];
        try { localStorage.setItem(TEXT_KEY, JSON.stringify(typed)); } catch (_) {}
    }
    const CO_DONG_BG = 'poster-co-dong.jpg?v=2';
    const TEAM_BG = 'poster-ra-mat.jpg?v=2';
    // Hình người màu đen (cao 1,3 m tính từ đùi lên đỉnh đầu): nam 0 và 2, nữ 1 và 3
    const FIGURES = [0, 1, 2, 3].map(i => `poster-nguoi-${i}.webp?v=2`);
    const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
    const MP_MODELS = 'https://storage.googleapis.com/mediapipe-models';
    const MP_TIMEOUT = 40000;

    // ---------- Dữ liệu của giải ----------
    const upper = (s) => String(s || '').normalize('NFC').trim().toUpperCase();
    const teamIds = () => (appState.teamsArranged ? Object.keys(appState.teams || {}) : []);
    const hasTeams = () => teamIds().length >= 2;
    const membersOf = (id) => appState.athletes
        .filter(a => a.teamId === id && !a.pendingApproval)
        .sort((a, b) => a.order - b.order);
    // "Đội 1 · Đối Tác Xanh" → tên lớn "ĐỐI TÁC XANH"
    function bigTeamName(id) {
        const full = String((appState.teams[id] || {}).name || '').trim();
        const m = full.match(/^đội\s*\d+\s*[·\-–:|]\s*(.+)$/iu);
        return upper(m ? m[1] : full);
    }
    const fmtKey = () => (window.TDF ? TDF.getFormat() : 'mlp_wave');
    // Khóa lựa chọn: 'TEAM_1' = cả đội (hoặc cặp cố định), 'TEAM_1|0' = cặp cuộn sóng thứ nhất của đội
    const wavePairs = (id) => {
        const n = membersOf(id).length;
        return fmtKey() === 'mlp_wave' && n > 2 ? Array.from({ length: n }, (_, i) => ({ key: `${id}|${i}`, ...getRollingPairForTeam(id, i) })) : [];
    };
    function entryOf(key) {
        const [id, wave] = String(key).split('|');
        const team = appState.teams[id];
        if (!team) return null;
        const teamFormat = !window.TDF || TDF.isTeamFormat();
        const members = wave === undefined ? membersOf(id) : getRollingPairForTeam(id, Number(wave)).players || [];
        // Cặp (hoặc VĐV đơn) thì ghi tên người; đội thì ghi tên đội
        const byName = wave !== undefined || (!teamFormat && members.length > 0 && members.length <= 2);
        const names = members.map(m => upper(m.name));
        const clubs = [...new Set(members.map(m => String(m.club || '').trim()).filter(Boolean))];
        const word = teamFormat ? 'ĐỘI THI ĐẤU' : members.length > 1 ? 'CẶP ĐẤU' : 'VẬN ĐỘNG VIÊN';
        const single = members.length === 1 && upper(team.name) === names[0];
        return {
            members, byName, word,
            title: byName ? names.join(' & ') : bigTeamName(id),
            label: !byName || single ? word : wave !== undefined ? `CẶP ĐẤU · ${bigTeamName(id)}` : upper(team.name),
            clubs: byName ? clubs.join('  &  ') : '',
            slug: slugAscii(wave === undefined && !byName ? team.name : members.map(m => m.name).join(' '))
        };
    }
    const formatName = () => {
        const f = window.TDF && TDF.FORMATS[fmtKey()];
        return f ? upper(f.name) : '';
    };
    const whenWhere = () => [field('time'), field('place')].filter(Boolean);
    const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result);
        fr.onerror = () => reject(fr.error);
        fr.readAsDataURL(blob);
    });

    // ---------- Công cụ vẽ ----------
    async function loadFonts() {
        const sample = 'Tam Điệp ĐƯỢC ỨNG';
        try {
            await Promise.all([
                ...['600', '700'].map(w => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, sample)),
                document.fonts.load('700 40px "Barlow Condensed"', sample)
            ]);
        } catch (_) {}
    }
    function newCanvas(w = W, h = H) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        return [c, ctx];
    }
    function goldFill(ctx, top, bottom) {
        const g = ctx.createLinearGradient(0, top, 0, bottom);
        g.addColorStop(0, '#FFF3BE'); g.addColorStop(0.5, '#F3CE62'); g.addColorStop(1, '#D9A33A');
        return g;
    }
    // Chữ căn giữa tại cx, chân chữ ở y; tự nhỏ lại cho vừa maxW. stretch > 1: kéo cao chữ. Trả về cỡ chữ.
    function centerText(ctx, text, cx, y, { size, maxW, font = POSTER, weight = 700, fill = '#fff', stretch = 1, spacing = 0, shadow = true }) {
        ctx.save();
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
        const s = fitCanvasFont(ctx, text, maxW, size, 14, weight, font);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'alphabetic';
        ctx.translate(cx + ('letterSpacing' in ctx ? spacing / 2 : 0), y);
        ctx.scale(1, stretch);
        if (shadow) { ctx.shadowColor = 'rgba(2,20,45,.55)'; ctx.shadowBlur = 14 * S; ctx.shadowOffsetY = 4 * S; }
        ctx.fillStyle = fill === 'gold' ? goldFill(ctx, -s * 0.75, 0) : fill;
        ctx.fillText(text, 0, 0, maxW);
        ctx.restore();
        return s;
    }
    // Chia chữ thành tối đa 2 dòng cân nhau khi một dòng phải thu nhỏ quá nhiều
    function balanceLines(ctx, text, size, maxW, minSize, family = POSTER) {
        ctx.font = `700 ${size}px ${family}`;
        const words = text.split(/\s+/);
        const wide = (t) => ctx.measureText(t).width;
        if (words.length < 2 || wide(text) * (minSize / size) <= maxW) return [text];
        let best = [text], bestW = Infinity;
        for (let i = 1; i < words.length; i++) {
            const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
            const w = Math.max(wide(pair[0]), wide(pair[1]));
            if (w < bestW) { best = pair; bestW = w; }
        }
        return best;
    }
    // Logo FAST 30 có chữ xanh và đỏ nên đặt trên thẻ trắng viền vàng
    const loadLogo = async () => (await loadCanvasImage(LOGO)) || loadCanvasImage(LOGO_SRC);
    function drawLogo(ctx, logo, cx, cy, h) {
        if (!logo) return;
        const w = h * 1.2, x = cx - w / 2, y = cy - h / 2;
        ctx.save();
        ctx.shadowColor = 'rgba(0,30,32,.45)'; ctx.shadowBlur = 18 * S; ctx.shadowOffsetY = 5 * S;
        canvasRoundRect(ctx, x, y, w, h, 22);
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 4; ctx.strokeStyle = '#E5C158'; ctx.stroke();
        const r = Math.min((w - 20) / logo.width, (h - 12) / logo.height);
        ctx.drawImage(logo, cx - logo.width * r / 2, cy - logo.height * r / 2, logo.width * r, logo.height * r);
        ctx.restore();
    }

    function drawQuestion(ctx, cx, cy, size) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.font = `700 ${Math.round(size)}px ${POSTER}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.shadowColor = 'rgba(255,214,90,.55)'; ctx.shadowBlur = size * 0.16 * S;
        ctx.fillStyle = goldFill(ctx, -size * 0.36, size * 0.36);
        ctx.fillText('?', 0, size * 0.35);
        ctx.restore();
    }

    // ---------- Ảnh 1: cổ động ----------
    async function renderCoDong(key) {
        const [bg, logo] = await Promise.all([loadCanvasImage(CO_DONG_BG), loadLogo(), loadFonts()]);
        const [canvas, ctx] = newCanvas(W * S, H * S);
        ctx.scale(S, S);
        ctx.fillStyle = `rgb(${MAIN})`; ctx.fillRect(0, 0, W, H);
        if (bg) drawCover(ctx, bg, 0, 0, W, H);

        // Dải giữa làm nền cho chữ, vẫn thấy cảnh phía sau
        const PX = 236, PW = W - PX * 2, CX = W / 2, TW = PW - 44;
        const panel = ctx.createLinearGradient(0, 0, 0, H);
        panel.addColorStop(0, `rgba(${MAIN},.90)`); panel.addColorStop(0.45, `rgba(${MAIN},.66)`); panel.addColorStop(1, `rgba(${MAIN},.94)`);
        ctx.fillStyle = panel; ctx.fillRect(PX, 0, PW, H);
        drawQuestion(ctx, 104, 446, 190);
        drawQuestion(ctx, 984, 392, 190);

        drawLogo(ctx, logo, CX, 104, 150);
        const entry = key === GENERAL ? null : entryOf(key);
        const byName = Boolean(entry && entry.byName);
        // Chữ CÙNG có dấu nên thấp hơn, chừa chỗ dưới logo
        centerText(ctx, byName ? 'CÙNG' : 'MANG', CX, 474, { size: 215, maxW: TW, stretch: byName ? 1.2 : 1.5, spacing: 10 });
        centerText(ctx, byName ? 'RA SÂN' : 'MÀU ÁO', CX, 634, { size: 136, maxW: TW, spacing: 14 });

        const name = entry ? entry.title : 'ĐỘI CỦA BẠN';
        // Cặp: mỗi VĐV một dòng
        const nameLines = byName && entry.members.length === 2
            ? [`${upper(entry.members[0].name)} &`, upper(entry.members[1].name)]
            : balanceLines(ctx, name, 118, TW, 74);
        let y = byName ? 662 : 648;
        nameLines.forEach(line => {
            const size = nameLines.length > 1 ? 72 : 100;
            y += nameLines.length > 1 ? 94 : 136;
            centerText(ctx, line, CX, y, { size, maxW: TW, fill: 'gold' });
        });
        y += nameLines.length > 1 ? 80 : 90;
        centerText(ctx, byName ? 'TẠI' : 'ĐẾN', CX, y, { size: 50, maxW: TW, font: TEXT, weight: 600, spacing: 8 });
        const title = upper(field('title'));
        const titleLines = balanceLines(ctx, title, 76, TW, 58);
        titleLines.forEach(line => {
            y += 86;
            centerText(ctx, line, CX, y, { size: 74, maxW: TW });
        });
        const info = whenWhere();
        if (info.length) {
            ctx.fillStyle = '#E5C158'; ctx.fillRect(CX - 60, H - 158, 120, 4);
            info.forEach((t, i) => centerText(ctx, t, CX, H - 104 + i * 46, { size: 32, maxW: TW, font: TEXT, weight: i ? 600 : 700, fill: i ? '#fff' : '#FFE27A' }));
        }
        return canvas;
    }

    // ---------- Tách nền ảnh VĐV ----------
    let visionPromise = null;
    function loadVision() {
        if (!visionPromise) {
            const load = (async () => {
                const v = await import(`${MP}/vision_bundle.mjs`);
                const files = await v.FilesetResolver.forVisionTasks(`${MP}/wasm`);
                const base = (path) => ({ modelAssetPath: `${MP_MODELS}/${path}`, delegate: 'CPU' });
                const [segmenter, faces] = await Promise.all([
                    v.ImageSegmenter.createFromOptions(files, {
                        baseOptions: base('image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite'),
                        runningMode: 'IMAGE', outputConfidenceMasks: true, outputCategoryMask: false
                    }),
                    v.FaceDetector.createFromOptions(files, {
                        baseOptions: base('face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite'),
                        runningMode: 'IMAGE'
                    })
                ]);
                return { segmenter, faces };
            })();
            const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('vision timeout')), MP_TIMEOUT));
            visionPromise = Promise.race([load, timeout]).catch(err => { visionPromise = null; throw err; });
        }
        return visionPromise;
    }

    async function athletePhoto(ath) {
        const hd = cardHdPhotos[ath.id];
        if (hd) return hd;
        const src = cleanAvatar(ath.avatar);
        return src ? loadCanvasImage(src) : null;
    }

    // Ảnh đã tách nền giữ trong phiên: theo đối tượng ảnh, và theo chuỗi ảnh với ảnh lưu trong dữ liệu giải
    const cutoutCache = new WeakMap(), cutoutBySrc = new Map();
    const biggestFace = (faces, src) => (faces.detect(src).detections || [])
        .map(d => d.boundingBox).filter(Boolean)
        .sort((a, b) => b.width * b.height - a.width * a.height)[0];
    // Vị trí khuôn mặt theo toạ độ ảnh gốc; null nếu không thấy mặt hoặc máy không tải được bộ nhận diện
    async function faceOf(photo) {
        try {
            const wait = new Promise((_, reject) => setTimeout(() => reject(new Error('face timeout')), 15000));
            const { faces } = await Promise.race([loadVision(), wait]);
            const k = Math.min(1, 640 / Math.max(photo.width, photo.height));
            const [src, sctx] = newCanvas(Math.round(photo.width * k), Math.round(photo.height * k));
            sctx.drawImage(photo, 0, 0, src.width, src.height);
            let b = biggestFace(faces, src);
            // Bộ nhận diện hay bỏ sót mặt nhỏ: soi lại từng góc và giữa ảnh, phóng to
            if (!b) {
                const tw = src.width * 0.6, th = src.height * 0.6;
                let best = 0; // lấy kết quả chắc chắn nhất, vì ảnh phóng to dễ nhận nhầm logo, hoa văn
                for (const [fx, fy] of [[0.5, 0.5], [0, 0], [1, 0], [0.5, 0], [0, 1], [1, 1]]) {
                    const ox = (src.width - tw) * fx, oy = (src.height - th) * fy, z = 640 / Math.max(tw, th);
                    const [tile, tctx] = newCanvas(Math.round(tw * z), Math.round(th * z));
                    tctx.drawImage(src, ox, oy, tw, th, 0, 0, tile.width, tile.height);
                    for (const { boundingBox: t, categories } of faces.detect(tile).detections || []) {
                        const score = categories?.[0]?.score || 0;
                        if (!t || score <= best) continue;
                        best = score;
                        b = { originX: ox + t.originX / z, originY: oy + t.originY / z, width: t.width / z, height: t.height / z };
                    }
                }
            }
            return b ? { x: (b.originX + b.width / 2) / k, y: (b.originY + b.height / 2) / k, h: b.height / k } : null;
        } catch (err) {
            console.warn('Không tìm được khuôn mặt:', err);
            return null;
        }
    }
    // Trả về { img, face:{x,y,h} } theo toạ độ của img; null nếu ảnh không có người
    async function cutout(photo) {
        const hit = cutoutCache.get(photo) || cutoutBySrc.get(photo.src);
        if (hit !== undefined) return hit;
        const { segmenter, faces } = await loadVision();
        const k = Math.min(1, 1280 / Math.max(photo.width, photo.height));
        const w = Math.round(photo.width * k), h = Math.round(photo.height * k);
        const [src, sctx] = newCanvas(w, h);
        sctx.drawImage(photo, 0, 0, w, h);

        const box = biggestFace(faces, src);
        const res = segmenter.segment(src);
        const mask = res.confidenceMasks[res.confidenceMasks.length - 1];
        const data = mask.getAsFloat32Array(), mw = mask.width, mh = mask.height;
        const [mc, mctx] = newCanvas(mw, mh);
        const px = mctx.createImageData(mw, mh);
        let area = 0, top = mh, left = 0, right = 0;
        for (let i = 0; i < data.length; i++) {
            const t = Math.max(0, Math.min(1, (data[i] - 0.55) / 0.35));
            const a = t * t * (3 - 2 * t);
            px.data[i * 4 + 3] = a * 255;
            if (a > 0.5) {
                area++;
                const x = i % mw, yy = (i - x) / mw;
                if (yy < top) top = yy;
                if (x < 2) left++;
                if (x > mw - 3) right++;
            }
        }
        res.close();
        let out = null;
        if (area / data.length > 0.06) {
            mctx.putImageData(px, 0, 0);
            sctx.globalCompositeOperation = 'destination-in';
            sctx.drawImage(mc, 0, 0, w, h);
            // Người bị cắt ở mép ảnh: làm mờ dần để không lộ đường cắt thẳng
            const fade = (x0, y0, x1, y1) => {
                const g = sctx.createLinearGradient(x0, y0, x1, y1);
                g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000');
                sctx.fillStyle = g; sctx.fillRect(0, 0, w, h);
            };
            fade(0, h, 0, h * 0.86);
            if (left > mh * 0.04) fade(0, 0, w * 0.10, 0);
            if (right > mh * 0.04) fade(w, 0, w * 0.90, 0);
            sctx.globalCompositeOperation = 'source-over';
            const face = box
                ? { x: box.originX + box.width / 2, y: box.originY + box.height / 2, h: box.height }
                : { x: w / 2, y: (top / mh) * h + h * 0.2, h: h * 0.3 };
            out = { img: src, face };
        }
        cutoutCache.set(photo, out);
        if (/^data:/.test(photo.src || '')) cutoutBySrc.set(photo.src, out);
        return out;
    }

    // ---------- Ảnh 2: ra mắt đội ----------
    // Hình người màu đen; M là số điểm ảnh ứng với 1 m, top là đỉnh đầu
    function drawFigure(ctx, figures, x, top, M, ath, i, { front = false, mirror = false } = {}) {
        const female = ath.gender === 'Nữ';
        // Người hàng trước không giơ vợt cao để khỏi che dấu ? của hàng sau
        const img = figures[front ? (female ? 1 : 2) : (female ? 1 : 0) + ((i >> 1) & 1) * 2];
        const h = M * 1.3, w = h * 5 / 6, y = top - M * 0.165;
        if (img) {
            ctx.save();
            ctx.translate(x, 0);
            if (((i + (i >> 2)) & 1) !== (mirror ? 1 : 0)) ctx.scale(-1, 1);
            ctx.shadowColor = 'rgba(130,235,235,.45)'; ctx.shadowBlur = 16 * S;
            ctx.drawImage(img, -w / 2, y, w, h);
            ctx.restore();
        }
    }
    const figureQuestion = (ctx, x, top, M) => drawQuestion(ctx, x, top + M * 0.405, M * 0.30);

    // Phần dưới: nền xanh ngọc, dải lụa vàng hai bên
    function drawTeamForeground(ctx, y0) {
        const edge = (x, off) => y0 + off - 250 * Math.pow(Math.abs(x - W / 2) / (W / 2), 1.7);
        const curve = (off) => {
            ctx.beginPath();
            for (let x = -20; x <= W + 20; x += 20) ctx[x < 0 ? 'moveTo' : 'lineTo'](x, edge(x, off));
        };
        const mist = ctx.createLinearGradient(0, y0 - 190, 0, y0 + 10);
        mist.addColorStop(0, `rgba(${MAIN},0)`); mist.addColorStop(1, `rgba(${MAIN},.95)`);
        ctx.fillStyle = mist; ctx.fillRect(0, y0 - 190, W, 210);

        curve(0); ctx.lineTo(W + 20, H); ctx.lineTo(-20, H); ctx.closePath();
        const g = ctx.createLinearGradient(0, y0 - 200, 0, H);
        g.addColorStop(0, `rgb(${LIGHT})`); g.addColorStop(0.45, `rgb(${MAIN})`); g.addColorStop(1, '#004A4D');
        ctx.fillStyle = g; ctx.fill();

        // Dải lụa: nhiều nét mảnh sát nhau, đậm ở hai mép, mờ dần vào giữa
        const N = 54;
        for (let i = 0; i < N; i++) {
            const t = i / (N - 1);
            const color = t < 0.24 ? '247,214,96' : t < 0.36 ? '205,160,52' : t < 0.75 ? LIGHT : MAIN;
            const a = t < 0.36 ? 1 : 0.95 * (1 - t) + 0.2;
            const s = ctx.createLinearGradient(0, 0, W, 0);
            s.addColorStop(0, `rgba(${color},${a})`); s.addColorStop(0.30, `rgba(${color},${a * 0.5})`); s.addColorStop(0.5, `rgba(${color},${t < 0.24 ? 0.7 : 0})`);
            s.addColorStop(0.70, `rgba(${color},${a * 0.5})`); s.addColorStop(1, `rgba(${color},${a})`);
            ctx.beginPath();
            for (let x = -20; x <= W + 20; x += 20) {
                const k = Math.pow(Math.abs(x - W / 2) / (W / 2), 1.5);
                ctx[x < 0 ? 'moveTo' : 'lineTo'](x, edge(x, 2 + i * (0.35 + 2.3 * k)));
            }
            ctx.strokeStyle = s; ctx.lineWidth = 2.7; ctx.stroke();
        }
    }

    // Chia VĐV thành các hàng, hàng sau đông hơn để so le
    function groupRows(n) {
        if (n <= 4) return [n];
        if (n <= 9) { const back = Math.floor(n / 2) + 1; return [back, n - back]; }
        const back = Math.ceil(n / 3) + (n % 3 === 1 ? 0 : 1), mid = Math.ceil((n - back) / 2);
        return [back, mid, n - back - mid];
    }

    function drawCirclePhoto(ctx, photo, cx, cy, r) {
        ctx.save();
        ctx.shadowColor = 'rgba(2,20,45,.5)'; ctx.shadowBlur = 22 * S; ctx.shadowOffsetY = 8 * S;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = goldFill(ctx, cy - r, cy + r); ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.beginPath(); ctx.arc(cx, cy, r - Math.max(4, r * 0.05), 0, 7); ctx.clip();
        ctx.fillStyle = `rgb(${NAVY})`; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        if (photo) drawCover(ctx, photo, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
        if (!photo) drawQuestion(ctx, cx, cy, r * 1.3);
    }

    // Nhóm hình người màu đen: hàng sau cao hơn, đứng so le để thấy đủ dấu ?
    function drawFigureGroup(ctx, figures, people, bottom) {
        const rows = groupRows(people.length);
        const M = Math.min({ 1: 500, 2: 390, 3: 300 }[rows.length], 1000 / Math.max(...rows) / 0.44);
        let idx = 0;
        rows.forEach((count, r) => {
            const gap = Math.min(M * 0.74, 980 / count);
            const top = bottom - M * 0.98 - (rows.length - 1 - r) * M * 0.58;
            const line = people.slice(idx, idx + count).map((p, i) => {
                const off = i - (count - 1) / 2;
                return { p, off: Math.abs(off), x: W / 2 + off * gap, top: top + (count > 1 ? M * 0.10 * Math.pow(Math.abs(off) / ((count - 1) / 2), 2) : 0) };
            });
            idx += count;
            // Cặp 2 người: lật hình để hai vợt quay ra ngoài
            line.sort((a, b) => b.off - a.off).forEach(({ p, x, top: y }) => drawFigure(ctx, figures, x, y, M, p.ath, p.i, { front: r > 0, mirror: people.length === 2 }));
            // Dấu ? vẽ sau cả hàng để vợt người bên cạnh không che mất
            line.forEach(({ x, top: y }) => figureQuestion(ctx, x, y, M));
        });
    }

    function drawGroup(ctx, figures, people, bottom) {
        const rows = groupRows(people.length);
        const caps = { 1: 165, 2: 145, 3: 112 };
        const F = Math.min(caps[rows.length], 1000 / Math.max(...rows) / 1.2);
        const dy = F * 1.5;
        let idx = 0;
        rows.forEach((count, r) => {
            const gap = Math.min(F * (rows.length === 1 ? 2.1 : 1.75), 960 / count);
            const y = bottom - F * (rows.length === 1 ? 2 : 1.3) - (rows.length - 1 - r) * dy;
            const line = people.slice(idx, idx + count).map((p, i) => {
                const off = i - (count - 1) / 2;
                const edge = count > 1 ? Math.abs(off) / ((count - 1) / 2) : 0;
                return { p, off: Math.abs(off), x: W / 2 + off * gap, y: y + F * 0.42 * edge * edge * (rows.length > 1 && r === 0 ? 1 : 0.35) };
            });
            idx += count;
            // Vẽ từ ngoài vào giữa để người đứng giữa ở trên cùng
            line.sort((a, b) => b.off - a.off).forEach(({ p, x, y: cy }) => {
                if (!p.cut) {
                    if (p.photo) drawCirclePhoto(ctx, p.photo, x, cy + F * 0.1, F * 0.82);
                    else {
                        drawFigure(ctx, figures, x, cy - F * 0.7, F * 4.4, p.ath, p.i);
                        figureQuestion(ctx, x, cy - F * 0.7, F * 4.4);
                    }
                    return;
                }
                const { img, face } = p.cut;
                // Hầu như không phóng ảnh quá cỡ gốc: ảnh đăng ký chỉ 400×400, phóng to là mờ
                const lone = rows.length === 1;
                const k = Math.min(lone ? 1.2 : 1, Math.max(F * 1.7 / img.width, Math.min(F * 6 / img.width, F / face.h)));
                // Ảnh nhỏ thì hạ xuống để thân người vẫn chạm dải lụa phía dưới
                if (r === rows.length - 1) cy = Math.max(cy, bottom - (lone ? 35 : 0) - (img.height * 0.9 - face.y) * k);
                ctx.save();
                ctx.shadowColor = 'rgba(3,28,66,.55)'; ctx.shadowBlur = 20 * S; ctx.shadowOffsetY = 6 * S;
                ctx.drawImage(img, x - face.x * k, cy - face.y * k, img.width * k, img.height * k);
                ctx.restore();
            });
        });
    }

    // Cắt ảnh theo khung w×h (điểm ảnh thật), mặt nằm giữa, hơi cao; ảnh nhỏ thì làm nét lại sau khi phóng
    function cropPhoto(photo, face, w, h) {
        const fit = Math.max(w / photo.width, h / photo.height);
        // Mặt nhỏ thì phóng thêm cho hai VĐV cân nhau; ảnh càng nhỏ càng ít phóng để khỏi mờ
        const zoom = face ? Math.max(1, Math.min(photo.width >= 900 ? 2.5 : 1.8, h * 0.36 / (face.h * fit))) : 1;
        const k = fit * zoom, sw = w / k, sh = h / k;
        const clamp = (v, max) => Math.max(0, Math.min(max, v));
        const sx = clamp((face ? face.x : photo.width / 2) - sw / 2, photo.width - sw);
        const sy = clamp(face ? face.y - sh * 0.42 : (photo.height - sh) * 0.3, photo.height - sh);
        const [c, cctx] = newCanvas(w, h);
        cctx.filter = 'brightness(1.06) contrast(1.05) saturate(1.1)'; // Safari cũ bỏ qua dòng này, ảnh vẫn đúng
        cctx.drawImage(photo, sx, sy, sw, sh, 0, 0, w, h);
        if (k > 1.2) {
            const [b, bctx] = newCanvas(w, h);
            const small = newCanvas(Math.round(w / (k * 1.6)), Math.round(h / (k * 1.6)));
            small[1].drawImage(c, 0, 0, small[0].width, small[0].height);
            bctx.drawImage(small[0], 0, 0, w, h);
            const img = cctx.getImageData(0, 0, w, h), blur = bctx.getImageData(0, 0, w, h).data, d = img.data;
            for (let i = 0; i < d.length; i++) if (i % 4 !== 3) d[i] += (d[i] - blur[i]) * 0.55;
            cctx.putImageData(img, 0, 0);
        }
        return c;
    }

    // Cặp hoặc VĐV đơn dùng ảnh thật: khung ảnh lớn viền vàng, tên ở chân khung
    function drawPhotoCards(ctx, figures, people) {
        const two = people.length === 2;
        const cw = two ? 456 : 540, ch = 570, gap = 32, y = 196, R = 36, B = 9;
        const x0 = (W - cw * people.length - gap * (people.length - 1)) / 2;
        const glow = ctx.createRadialGradient(W / 2, y + ch / 2, 120, W / 2, y + ch / 2, 640);
        glow.addColorStop(0, 'rgba(120,245,235,.5)'); glow.addColorStop(1, 'rgba(120,245,235,0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
        people.forEach((p, i) => {
            const x = x0 + i * (cw + gap);
            ctx.save();
            ctx.shadowColor = 'rgba(0,30,32,.6)'; ctx.shadowBlur = 34 * S; ctx.shadowOffsetY = 12 * S;
            canvasRoundRect(ctx, x, y, cw, ch, R);
            const edge = ctx.createLinearGradient(x, y, x + cw, y + ch);
            edge.addColorStop(0, '#FFF3BE'); edge.addColorStop(0.5, '#F3CE62'); edge.addColorStop(1, '#D9A33A');
            ctx.fillStyle = edge; ctx.fill();
            ctx.restore();

            ctx.save();
            const ix = x + B, iy = y + B, iw = cw - B * 2, ih = ch - B * 2;
            canvasRoundRect(ctx, ix, iy, iw, ih, R - B); ctx.clip();
            const back = ctx.createLinearGradient(0, iy, 0, iy + ih);
            back.addColorStop(0, `rgb(${LIGHT})`); back.addColorStop(1, `rgb(${NAVY})`);
            ctx.fillStyle = back; ctx.fillRect(ix, iy, iw, ih);
            if (p.photo) ctx.drawImage(cropPhoto(p.photo, p.face, Math.round(iw * S), Math.round(ih * S)), ix, iy, iw, ih);
            else {
                drawFigure(ctx, figures, x + cw / 2, iy + 90, 470, p.ath, p.i, { front: true });
                figureQuestion(ctx, x + cw / 2, iy + 90, 470);
            }
            ctx.restore();

            // Bảng tên đè lên chân khung
            const name = upper(p.ath.name), nw = cw - 56, nh = 74, nx = x + 28, ny = y + ch - 40;
            ctx.save();
            ctx.shadowColor = 'rgba(0,30,32,.5)'; ctx.shadowBlur = 16 * S; ctx.shadowOffsetY = 5 * S;
            canvasRoundRect(ctx, nx, ny, nw, nh, 20);
            ctx.fillStyle = goldFill(ctx, ny, ny + nh); ctx.fill();
            ctx.restore();
            centerText(ctx, name, x + cw / 2, ny + 54, { size: 50, maxW: nw - 36, fill: '#00484B', shadow: false });
        });
    }

    function drawFramedGrid(ctx, people, bottom) {
        const top = 190;
        const rows = groupRows(people.length);
        const r = Math.min(rows.length === 1 ? 170 : 200, 1000 / Math.max(...rows) / 2 - 8, (bottom - top) / rows.length / 2 - 34);
        const dy = r * 2 + 62;
        const y0 = (top + bottom) / 2 - ((rows.length - 1) * dy) / 2 - 20;
        let idx = 0;
        rows.forEach((count, row) => {
            const gap = Math.min(1000 / count, r * 2 + 40);
            for (let i = 0; i < count; i++) {
                const p = people[idx++];
                const x = W / 2 + (i - (count - 1) / 2) * gap, y = y0 + row * dy;
                drawCirclePhoto(ctx, p.photo, x, y, r);
                centerText(ctx, upper(p.ath.name), x, y + r + 34, { size: 30, maxW: gap - 12, fill: '#fff' });
            }
        });
    }

    // real: dùng ảnh thật của VĐV. cut: tách nền ảnh thật (tắt thì ảnh nằm trong khung tròn)
    async function renderRaMat(key, { real = false, cut = true } = {}) {
        const entry = entryOf(key), members = entry.members;
        const [logo, bg, figures, photos] = await Promise.all([
            loadLogo(),
            loadCanvasImage(TEAM_BG),
            Promise.all(FIGURES.map(loadCanvasImage)),
            Promise.all(members.map(ath => (real ? athletePhoto(ath) : null))),
            loadFonts(),
            ensureQrLib().catch(() => null)
        ]);
        const people = members.map((ath, i) => ({ ath, i, photo: photos[i], cut: null }));
        let cutFailed = false;
        const cards = real && people.length <= 2;
        if (cards) await Promise.all(people.map(async p => { if (p.photo) p.face = await faceOf(p.photo); }));
        else if (real && cut && people.some(p => p.photo)) {
            try {
                for (const p of people) if (p.photo) p.cut = await cutout(p.photo);
            } catch (err) {
                console.warn('Không tách được nền ảnh:', err);
                cutFailed = true;
            }
        }

        const [canvas, ctx] = newCanvas(W * S, H * S);
        ctx.scale(S, S);
        const BASE = 862; // chân nhóm ảnh, dưới đó là phần chữ
        ctx.fillStyle = `rgb(${MAIN})`; ctx.fillRect(0, 0, W, H);
        if (bg) drawCover(ctx, bg, 0, 0, W, H);
        const framed = real && !cards && (!cut || cutFailed);
        if (!real) drawFigureGroup(ctx, figures, people, BASE);
        else if (!framed && !cards) drawGroup(ctx, figures, people, BASE);
        drawTeamForeground(ctx, framed ? BASE + 8 : BASE);
        if (framed) drawFramedGrid(ctx, people, BASE - 40);
        if (cards) drawPhotoCards(ctx, figures, people);
        drawLogo(ctx, logo, W / 2, 92, 140);

        const CX = W / 2;
        centerText(ctx, `★  ${entry.label}  ★`, CX, 912, { size: 38, maxW: 900, spacing: 3 });
        const lift = entry.clubs ? 14 : 0; // chừa chỗ cho dòng đơn vị / công ty
        const stripe = ctx.createLinearGradient(0, 0, W, 0);
        stripe.addColorStop(0, 'rgba(255,255,255,0)'); stripe.addColorStop(0.5, 'rgba(255,255,255,.20)'); stripe.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = stripe; ctx.fillRect(0, 932, W, 92 - lift);
        centerText(ctx, entry.title, CX, 1010 - lift, { size: lift ? 68 : 82, maxW: 960, fill: 'gold', spacing: 2 });
        if (entry.clubs) centerText(ctx, entry.clubs, CX, 1042, { size: 26, maxW: 940, font: TEXT, weight: 600 });
        centerText(ctx, 'CHÍNH THỨC THAM GIA', CX, 1070 + lift, { size: lift ? 36 : 44, maxW: 900, spacing: 2, fill: '#FDE047' });
        centerText(ctx, upper(field('title')), CX, 1128 + lift / 2, { size: 58 - lift / 2, maxW: 960 });

        // Băng thể thức
        const fmt = formatName();
        if (fmt) {
            const label = `THỂ THỨC: ${fmt}`;
            ctx.font = `700 38px ${POSTER}`;
            const bw = Math.min(860, ctx.measureText(label).width + 130), bx = CX - bw / 2, by = 1150, bh = 56;
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw - 24, by + bh / 2); ctx.lineTo(bx + bw, by + bh);
            ctx.lineTo(bx, by + bh); ctx.lineTo(bx + 24, by + bh / 2); ctx.closePath(); ctx.fill();
            centerText(ctx, label, CX, by + 42, { size: 38, maxW: bw - 80, fill: `rgb(${NAVY})`, shadow: false });
        }

        // Thời gian, địa điểm (trái) và mã QR trang giải (phải)
        const QS = 116, qx = W - 40 - QS, qy = H - 24 - QS;
        const info = whenWhere();
        info.forEach((t, i) => {
            const label = info.length === 2 ? ['THỜI GIAN', 'ĐỊA ĐIỂM'][i] : 'ĐỊA ĐIỂM';
            const ly = info.length === 2 ? 1262 + i * 48 : 1286;
            ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
            ctx.font = `700 22px ${TEXT}`; ctx.fillStyle = '#FFE27A';
            ctx.fillText(label, 44, ly);
            fitCanvasFont(ctx, t, 420, 28, 18, 700, TEXT);
            ctx.fillStyle = '#fff';
            ctx.fillText(t, 188, ly, 420);
        });
        if (window.qrcode) {
            const { n, isDark } = buildQrMatrix(`${PUBLIC_MLP_URL}#dieu-hanh`);
            canvasRoundRect(ctx, qx - 232, qy + 16, 250, QS - 32, 16);
            ctx.fillStyle = `rgb(${NAVY})`; ctx.fill();
            centerText(ctx, 'QUÉT MÃ QR', qx - 118, qy + 56, { size: 36, maxW: 200, shadow: false });
            centerText(ctx, 'Xem lịch đấu, tỷ số', qx - 118, qy + 82, { size: 18, maxW: 206, font: TEXT, weight: 600, shadow: false });
            canvasRoundRect(ctx, qx, qy, QS, QS, 12);
            ctx.fillStyle = '#fff'; ctx.fill();
            const cell = Math.floor((QS - 14) / n), o = (QS - cell * n) / 2;
            ctx.fillStyle = '#00282A';
            for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (isDark(r, c)) ctx.fillRect(Math.round(qx + o) + c * cell, Math.round(qy + o) + r * cell, cell, cell);
        }
        return { canvas, cutFailed };
    }

    // ---------- Cửa sổ xem & tải ảnh ----------
    let current = '', turn = 0;
    const files = {}; // coDong | raMat → { file, url }

    function modal() {
        let box = document.getElementById('team-poster-modal');
        if (box) return box;
        const panel = (key, title) => `
            <div data-poster="${key}" class="space-y-2.5">
                <h4 class="font-bold text-sm text-slate-900">${title}</h4>
                <div class="relative rounded-2xl overflow-hidden bg-slate-100 border border-slate-200" style="aspect-ratio:4/5">
                    <img alt="${title}" class="w-full h-full block hidden">
                    <p data-status role="status" class="absolute inset-0 flex items-center justify-center text-center p-6 text-sm font-semibold text-slate-600"></p>
                </div>
                <div class="flex gap-2">
                    <a data-download href="#" download class="flex-1 py-3 rounded-2xl btn-td-orange text-center font-extrabold text-sm shadow pointer-events-none opacity-40">⬇️ Tải ảnh</a>
                    <button type="button" data-share class="hidden flex-1 py-3 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-sm">📤 Chia sẻ</button>
                </div>
            </div>`;
        box = document.createElement('div');
        box.id = 'team-poster-modal';
        box.className = 'hidden fixed inset-0 z-[65] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-labelledby', 'team-poster-title');
        box.innerHTML = `
            <div class="w-full max-w-3xl bg-white rounded-3xl p-4 sm:p-6 space-y-4 max-h-[96vh] overflow-y-auto shadow-2xl">
                <div class="flex items-center justify-between gap-2">
                    <h3 id="team-poster-title" class="font-display font-extrabold text-lg text-slate-900">Ảnh cặp đấu để đăng Zalo, Facebook</h3>
                    <button type="button" data-close aria-label="Đóng" class="w-10 h-10 shrink-0 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold">✕</button>
                </div>
                <div class="flex flex-col sm:flex-row sm:items-center gap-3">
                    <select data-team aria-label="Chọn cặp đấu hoặc đội" class="w-full sm:flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900"></select>
                    <label class="inline-flex items-center gap-2 text-sm font-semibold text-slate-700"><input type="checkbox" data-real class="w-5 h-5 accent-teal-700"> Dùng ảnh thật của VĐV</label>
                </div>
                <div data-hd class="hidden rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-2">
                    <p class="text-sm text-amber-950">Ảnh đăng ký trên web nhỏ nên có thể mờ. Chọn ảnh gốc trong máy để nét hơn (chỉ dùng để tạo ảnh, không tải lên web).</p>
                    <div data-hd-list class="flex flex-wrap gap-2"></div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    ${Object.keys(FIELDS).map(k => `
                    <label class="block text-sm font-semibold text-slate-700">${FIELDS[k].label}
                        <input type="text" data-field="${k}" maxlength="80" placeholder="${escapeHTML(FIELDS[k].fallback())}" class="mt-1 w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-base font-bold text-slate-900">
                    </label>`).join('')}
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    ${panel('coDong', 'Ảnh cổ động')}
                    ${panel('raMat', 'Ảnh ra mắt')}
                </div>
                <p class="text-sm text-slate-600">Trên điện thoại, nhấn giữ vào ảnh rồi chọn <strong>Lưu ảnh</strong> cũng được.</p>
            </div>`;
        document.body.appendChild(box);
        box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('[data-close]')) close(); });
        box.querySelector('[data-team]').addEventListener('change', (e) => { current = e.target.value; paint(); });
        let typing = 0;
        box.querySelectorAll('[data-field]').forEach(el => el.addEventListener('input', () => {
            setField(el.dataset.field, el.value);
            clearTimeout(typing);
            // Khoá nút tải ngay để không tải nhầm ảnh còn chữ cũ, ngừng gõ thì vẽ lại
            turn++;
            ['coDong', 'raMat'].forEach(k => setStatus(k, 'Đang tạo ảnh…'));
            typing = setTimeout(() => { if (!box.classList.contains('hidden')) paint(); }, 600);
        }));
        box.querySelector('[data-real]').addEventListener('change', () => paint(['raMat']));
        box.querySelectorAll('[data-poster]').forEach(el => {
            el.querySelector('[data-share]').addEventListener('click', () => share(el.dataset.poster));
        });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
        return box;
    }

    function setStatus(key, text) {
        const el = modal().querySelector(`[data-poster="${key}"]`);
        el.querySelector('img').classList.add('hidden');
        el.querySelector('[data-status]').textContent = text;
        el.querySelector('[data-share]').classList.add('hidden');
        const dl = el.querySelector('[data-download]');
        dl.removeAttribute('href');
        dl.classList.add('pointer-events-none', 'opacity-40');
        if (files[key]) { URL.revokeObjectURL(files[key].url); delete files[key]; }
    }

    async function show(key, canvas, name, myTurn) {
        const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('blob'))), 'image/jpeg', 0.9));
        const src = await blobToDataUrl(blob); // trình duyệt trong Zalo chỉ nhấn giữ lưu được ảnh dạng data URL
        if (myTurn !== turn) return;
        const el = modal().querySelector(`[data-poster="${key}"]`);
        const file = new File([blob], name, { type: 'image/jpeg' });
        files[key] = { file, url: URL.createObjectURL(blob) };
        const img = el.querySelector('img');
        img.src = src; img.classList.remove('hidden');
        el.querySelector('[data-status]').textContent = '';
        const dl = el.querySelector('[data-download]');
        dl.href = files[key].url; dl.download = name;
        dl.classList.remove('pointer-events-none', 'opacity-40');
        const canShare = Boolean(navigator.canShare && navigator.canShare({ files: [file] }));
        el.querySelector('[data-share]').classList.toggle('hidden', !canShare);
    }

    // Nút chọn ảnh gốc cho từng VĐV, chỉ hiện khi bật "Dùng ảnh thật". Dùng chung kho ảnh với thẻ VĐV (cardHdPhotos).
    function renderHdPickers(members, real) {
        const wrap = modal().querySelector('[data-hd]');
        wrap.classList.toggle('hidden', !real || !members.length);
        wrap.querySelector('[data-hd-list]').replaceChildren(...members.map(m => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'min-h-[40px] px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-amber-950';
            b.textContent = `${cardHdPhotos[m.id] ? '✓' : '📷'} ${m.name}`;
            b.onclick = () => pickHd(m.id);
            return b;
        }));
    }
    function pickHd(athId) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = async () => {
            const file = input.files && input.files[0];
            if (!file) return;
            const url = URL.createObjectURL(file), img = await loadCanvasImage(url);
            if (!img) { URL.revokeObjectURL(url); showToast('⚠️ Không đọc được ảnh này, hãy chọn ảnh JPG/PNG khác.'); return; }
            cardHdPhotos[athId] = img;
            paint(['raMat']);
        };
        input.click();
    }

    async function paint(keys = ['coDong', 'raMat']) {
        const box = modal(), myTurn = ++turn, key = current;
        const general = key === GENERAL, entry = general ? null : entryOf(key);
        renderHdPickers(entry ? entry.members : [], box.querySelector('[data-real]').checked);
        const slug = entry ? entry.slug : 'Giai';
        // Đổi lựa chọn khi ảnh kia chưa xong thì vẽ lại cả ảnh đó
        if (!files.coDong && !keys.includes('coDong')) keys = ['coDong', ...keys];
        keys.forEach(k => setStatus(k, 'Đang tạo ảnh…'));
        const fail = (which) => (err) => {
            console.error('Poster error:', err);
            if (myTurn === turn) setStatus(which, '⚠️ Chưa tạo được ảnh. Hãy đóng và mở lại cửa sổ này.');
        };
        if (keys.includes('coDong')) {
            await renderCoDong(key).then(c => show('coDong', c, `Co-dong-${slug}.jpg`, myTurn)).catch(fail('coDong'));
        }
        if (myTurn !== turn || !keys.includes('raMat')) return;
        if (!entry) { setStatus('raMat', 'Chọn một cặp hoặc một đội ở trên để tạo ảnh ra mắt.'); return; }
        if (!entry.members.length) { setStatus('raMat', 'Đội này chưa có VĐV.'); return; }
        const real = box.querySelector('[data-real]').checked;
        if (real) setStatus('raMat', 'Đang xử lý ảnh VĐV… Lần đầu có thể mất khoảng nửa phút.');
        await renderRaMat(key, { real }).then(async ({ canvas, cutFailed }) => {
            await show('raMat', canvas, `Ra-mat-${slug}.jpg`, myTurn);
            if (cutFailed && myTurn === turn) showToast('Máy này chưa tách được nền ảnh, đã dùng ảnh khung tròn.');
        }).catch(fail('raMat'));
    }

    async function share(key) {
        if (!files[key]) return;
        try { await navigator.share({ files: [files[key].file], title: field('title') }); }
        catch (err) { if (err?.name !== 'AbortError') showToast('Máy chưa hỗ trợ chia sẻ ảnh. Hãy nhấn giữ ảnh để lưu.'); }
    }

    function open(key) {
        if (!isBtcMode()) { showToast('🔒 Chỉ BTC mới tạo được ảnh cặp đấu.'); return; }
        if (!hasTeams()) { showToast('Chưa có danh sách đội. BTC xếp đội xong mới xuất được ảnh.'); return; }
        const box = modal(), ids = teamIds();
        const options = ids.flatMap(id => {
            const e = entryOf(id), name = appState.teams[id].name;
            return [
                { key: id, text: e.byName && upper(name) !== e.title ? `${name}: ${e.members.map(m => m.name).join(' + ')}` : name },
                ...wavePairs(id).map(p => ({ key: p.key, text: `\u2003Cặp ${p.label}: ${p.pairText}` }))
            ];
        });
        current = options.some(o => o.key === key) ? key : options[0].key;
        const sel = box.querySelector('[data-team]');
        sel.replaceChildren(...options.map(o => new Option(o.text, o.key)), new Option('Ảnh cổ động chung cho cả giải', GENERAL));
        sel.value = current;
        box.querySelectorAll('[data-field]').forEach(el => { el.value = field(el.dataset.field); });
        box.classList.remove('hidden');
        paint();
    }
    function close() {
        turn++;
        document.getElementById('team-poster-modal')?.classList.add('hidden');
    }

    // Nút trên thẻ của từng cặp / đội ở trang Danh sách (chỉ BTC)
    function cardButtonsHtml(id) {
        if (!isBtcMode() || !hasTeams() || !membersOf(id).length) return '';
        const btn = (key, text, title, main) => `<button type="button" onclick="TeamPosters.open('${escapeHTML(key)}')" title="${escapeHTML(title)}" class="min-h-[40px] px-3 py-2 rounded-xl text-xs font-extrabold ${main ? 'bg-td-dark hover:bg-td-deeper text-white' : 'bg-td-primary/10 hover:bg-td-primary/20 text-td-dark'}">${escapeHTML(text)}</button>`;
        const e = entryOf(id), pairs = wavePairs(id);
        const whole = btn(id, `🖼️ Tạo ảnh ${e.byName ? (e.members.length > 1 ? 'cặp đấu' : 'VĐV') : 'cả đội'}`, `Tạo ảnh đăng Zalo: ${e.title}`, true);
        return `
            <div class="pt-3 border-t border-slate-100 space-y-2">
                <div class="flex flex-wrap items-center gap-2">${whole}</div>
                ${pairs.length ? `<p class="text-xs font-bold text-slate-600">Tạo ảnh từng cặp:</p>
                <div class="flex flex-wrap gap-2">${pairs.map(p => btn(p.key, p.label, `Tạo ảnh đăng Zalo: ${p.pairText}`, false)).join('')}</div>` : ''}
            </div>`;
    }

    window.TeamPosters = { open, close, hasTeams, cardButtonsHtml, renderCoDong, renderRaMat };
})();
