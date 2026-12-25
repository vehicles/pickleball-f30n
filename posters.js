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
                ...['700', 'italic 800', 'italic 900'].map(w => document.fonts.load(`${w} 40px "Barlow Condensed"`, sample))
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

    // Mã QR luôn mở trang Điều hành (khách thấy trang Tỷ số trực tiếp)
    function drawQr(ctx, x, y, size) {
        if (!window.qrcode) return;
        const { n, isDark } = buildQrMatrix(`${PUBLIC_MLP_URL}#dieu-hanh`);
        canvasRoundRect(ctx, x, y, size, size, 12);
        ctx.fillStyle = '#fff'; ctx.fill();
        const cell = Math.floor((size - 14) / n), o = (size - cell * n) / 2;
        ctx.fillStyle = '#00282A';
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (isDark(r, c)) ctx.fillRect(Math.round(x + o) + c * cell, Math.round(y + o) + r * cell, cell, cell);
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

    // ---------- Ảnh VĐV trong thẻ cặp ----------
    // Ảnh được phép hụt một chút ở mép trên (đỉnh đầu không chui vào tiêu đề) và mép dưới (đã phủ màu)
    const GAP = 0.1;
    const coverScale = (photo, w, h) => Math.max(w / photo.width, h * (1 - GAP * 1.8) / photo.height);
    // Chọn cỡ mặt chung (điểm ảnh) để hai VĐV bằng nhau mà ít phải phóng to nhất
    function commonFace(people, w, h) {
        const mins = people.filter(p => p.photo && p.face).map(p => p.face.h * coverScale(p.photo, w, h));
        return Math.max(h * 0.25, ...mins);
    }
    // Phóng ảnh bằng Lanczos: mịn hơn hẳn cách phóng sẵn có của trình duyệt (nhất là Safari, hay bị răng cưa)
    function lanczos(src, sw, sh, w, h) {
        const taps = (from, to) => {
            const ratio = from / to, list = [];
            for (let i = 0; i < to; i++) {
                const c = (i + 0.5) * ratio - 0.5, first = Math.floor(c) - 2, ws = [];
                let sum = 0;
                for (let t = 0; t < 6; t++) {
                    const x = Math.PI * (c - first - t);
                    const v = Math.abs(x) < 1e-6 ? 1 : 3 * Math.sin(x) * Math.sin(x / 3) / (x * x);
                    ws.push(v); sum += v;
                }
                list.push({ at: ws.map((_, t) => Math.max(0, Math.min(from - 1, first + t))), ws: ws.map(v => v / sum) });
            }
            return list;
        };
        const tx = taps(sw, w), ty = taps(sh, h), mid = new Float32Array(w * sh * 3), out = new Float32Array(w * h * 3);
        for (let y = 0; y < sh; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
            let v = 0;
            for (let t = 0; t < 6; t++) v += src[(y * sw + tx[x].at[t]) * 4 + c] * tx[x].ws[t];
            mid[(y * w + x) * 3 + c] = v;
        }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
            let v = 0;
            for (let t = 0; t < 6; t++) v += mid[(ty[y].at[t] * w + x) * 3 + c] * ty[y].ws[t];
            out[(y * w + x) * 3 + c] = v;
        }
        return out;
    }
    // Lọc nhiễu JPEG nhẹ: chỉ trộn các điểm gần màu nhau nên nét mặt, gọng kính vẫn sắc
    function denoise(d, w, h) {
        const src = new Uint8ClampedArray(d);
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
            const o = (y * w + x) * 4;
            let sum = 0, a = 0, b = 0, c = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const n = o + (dy * w + dx) * 4;
                const diff = Math.abs(src[n] - src[o]) + Math.abs(src[n + 1] - src[o + 1]) + Math.abs(src[n + 2] - src[o + 2]);
                const k = (dx || dy ? 0.6 : 1) * Math.exp(-diff * diff / 1400);
                sum += k; a += src[n] * k; b += src[n + 1] * k; c += src[n + 2] * k;
            }
            d[o] = a / sum; d[o + 1] = b / sum; d[o + 2] = c / sum;
        }
    }
    function boxBlur(v, w, h, r) {
        const pass = (src, count, len, step, stride) => {
            const out = new Float32Array(src.length), size = r * 2 + 1;
            for (let l = 0; l < count; l++) {
                const o = l * stride, at = (i) => src[o + Math.max(0, Math.min(len - 1, i)) * step];
                let sum = 0;
                for (let i = -r; i <= r; i++) sum += at(i);
                for (let i = 0; i < len; i++) { out[o + i * step] = sum / size; sum += at(i + r + 1) - at(i - r); }
            }
            return out;
        };
        return pass(pass(v, h, w, 1, w), w, h, w, 1);
    }

    // Khung cắt trên ảnh gốc: mặt cao faceH, đỉnh đầu cách mép trên headAt (tỉ lệ khung) nếu ảnh cho phép
    function frameOf(photo, face, w, h, faceH, headAt) {
        const fit = coverScale(photo, w, h);
        const k = face ? fit * Math.max(1, Math.min(photo.width >= 900 ? 3 : 1.8, faceH / (face.h * fit))) : fit;
        const sw = w / k, sh = h / k;
        const clamp = (v, lo, hi) => Math.max(Math.min(lo, hi), Math.min(hi, v));
        const sx = clamp((face ? face.x : photo.width / 2) - sw / 2, 0, photo.width - sw);
        const headTop = face ? face.y - face.h * 1.02 : photo.height * 0.05;
        const sy = clamp(headTop - sh * headAt, -sh * GAP, photo.height - sh * (1 - GAP));
        return { k, sw, sh, sx, sy, head: (headTop - sy) / sh };
    }
    // Độ cao đỉnh đầu chung cho cả cặp: theo người có đầu nằm thấp nhất trong ảnh
    const HEAD = 0.085;
    function commonHead(people, w, h, faceH) {
        const heads = people.filter(p => p.photo && p.face).map(p => frameOf(p.photo, p.face, w, h, faceH, HEAD).head);
        return Math.min(0.17, Math.max(HEAD, ...heads));
    }

    // Cắt ảnh theo khung w×h (điểm ảnh thật), phóng mịn, làm nét nhẹ
    function cropPhoto(photo, face, w, h, faceH, headAt) {
        const { k, sw, sh, sx, sy } = frameOf(photo, face, w, h, faceH, headAt);

        // Phần khung quanh ảnh, ở độ phân giải gốc (ảnh nhỏ) hoặc cỡ in (ảnh lớn)
        const z = k > 1 ? 1 : k, cw = Math.round(sw * z), ch = Math.round(sh * z);
        const [c, cctx] = newCanvas(cw, ch);
        const px = -sx * z, py = -sy * z, pw = photo.width * z, ph = photo.height * z;
        // Mép hụt: kéo dài vài hàng điểm ảnh ngoài cùng, làm mờ cho tiệp
        const strip = Math.max(1, photo.height * 0.012), [s, sctx] = newCanvas(24, 1);
        const extend = (from, y, height) => {
            if (height <= 0) return;
            sctx.drawImage(photo, 0, from, photo.width, strip, 0, 0, 24, 1);
            cctx.drawImage(s, 0, 0, 24, 1, px, y, pw, height);
        };
        extend(0, 0, Math.ceil(py) + 1);
        extend(photo.height - strip, Math.floor(py + ph) - 1, ch - Math.floor(py + ph) + 1);
        // Ảnh phủ lên, mép hụt tan dần vào phần kéo dài để không thấy đường nối
        const [layer, lctx] = newCanvas(cw, ch);
        lctx.drawImage(photo, px, py, pw, ph);
        lctx.globalCompositeOperation = 'destination-out';
        const feather = (edge, inner) => {
            const g = lctx.createLinearGradient(0, edge, 0, inner);
            g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            lctx.fillStyle = g; lctx.fillRect(0, Math.min(edge, inner), cw, Math.abs(inner - edge));
        };
        if (py > 0) feather(Math.floor(py), py + ch * 0.05);
        if (py + ph < ch) feather(Math.ceil(py + ph), py + ph - ch * 0.12);
        cctx.drawImage(layer, 0, 0);

        const img = cctx.getImageData(0, 0, cw, ch);
        if (k > 1) denoise(img.data, cw, ch);
        const [out, octx] = newCanvas(w, h), res = octx.createImageData(w, h), d = res.data, N = w * h;
        const big = lanczos(img.data, cw, ch, w, h), luma = new Float32Array(N);
        for (let i = 0; i < N; i++) luma[i] = big[i * 3] * 0.299 + big[i * 3 + 1] * 0.587 + big[i * 3 + 2] * 0.114;
        // Ảnh tối thì nâng sáng nhẹ theo vùng mặt
        let light = 0, count = 0;
        const fx = face ? (face.x - sx) * k : w / 2, fy = face ? (face.y - sy) * k : h * 0.35, fr = face ? face.h * k * 0.35 : w * 0.15;
        for (let y = Math.max(0, Math.round(fy - fr)); y < Math.min(h, fy + fr); y += 3) for (let x = Math.max(0, Math.round(fx - fr)); x < Math.min(w, fx + fr); x += 3) { light += luma[y * w + x]; count++; }
        const mean = count ? Math.max(20, light / count) : 140;
        const gamma = Math.max(0.78, Math.min(1, Math.log(150 / 255) / Math.log(Math.min(250, mean) / 255)));
        // Làm nét trên độ sáng (không gây viền màu), có chặn biên để không hằn viền trắng
        const soft = boxBlur(boxBlur(luma, w, h, Math.max(1, Math.round(k * 0.7))), w, h, Math.max(1, Math.round(k * 0.7)));
        const amount = k > 1 ? 0.9 : 0.25;
        for (let i = 0; i < N; i++) {
            const add = Math.max(-22, Math.min(22, (luma[i] - soft[i]) * amount));
            const l = luma[i] + add, g = 255 * Math.pow(Math.max(0, Math.min(255, l)) / 255, gamma);
            for (let ch3 = 0; ch3 < 3; ch3++) d[i * 4 + ch3] = g + (big[i * 3 + ch3] - luma[i]) * 1.08;
            d[i * 4 + 3] = 255;
        }
        octx.putImageData(res, 0, 0);
        return out;
    }

    // Ảnh ra mắt cặp (hoặc VĐV đơn) theo kiểu thẻ VĐV bên MLP Tam Điệp: ảnh phủ rộng, tên nghiêng thật lớn,
    // dấu xác nhận, chân thẻ vàng. Viền vàng bo góc, ngoài 4 góc trong suốt nên phải lưu PNG.
    function drawPairCard(ctx, { entry, people, logo, figures }) {
        const FRAME = 12, RADIUS = 64, M = 56, K = (W - FRAME * 2) / W, CH = (H - FRAME * 2) / K;
        const GOLD = '#FFE53B', TEAL = '0,112,116';
        const two = people.length === 2, PY = 168, PB = 900, FY = 1186; // ảnh từ PY đến PB, chân thẻ từ FY
        const write = (text, x, y, { size, min = 24, maxW, font = POSTER, weight = '700', fill = '#fff', align = 'left' }) => {
            ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
            fitCanvasFont(ctx, text, maxW, size, min, weight, font);
            ctx.fillStyle = fill; ctx.fillText(text, x, y, maxW);
            return ctx.measureText(text);
        };
        canvasRoundRect(ctx, 0, 0, W, H, RADIUS);
        ctx.fillStyle = '#E5C158'; ctx.fill();
        canvasRoundRect(ctx, FRAME, FRAME, W - FRAME * 2, H - FRAME * 2, RADIUS - FRAME); ctx.clip();
        ctx.translate(FRAME, FRAME); ctx.scale(K, K);
        const bg = ctx.createLinearGradient(0, 0, W, CH);
        bg.addColorStop(0, '#00979C'); bg.addColorStop(0.5, '#00B0B5'); bg.addColorStop(1, '#00757A');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, CH);

        // Ảnh: cặp thì chia đôi bằng đường chéo vàng
        const TOPX = 576, BOTX = 504, PW = Math.round((two ? TOPX : W) * S), PHH = Math.round((PB - PY) * S);
        const faceH = commonFace(people, PW, PHH), headAt = commonHead(people, PW, PHH, faceH);
        people.forEach((p, i) => {
            const x = two && i ? BOTX : 0, w = two ? TOPX : W, h = PB - PY;
            ctx.save();
            if (two) {
                ctx.beginPath();
                ctx.moveTo(i ? W : 0, PY); ctx.lineTo(TOPX, PY); ctx.lineTo(BOTX, PB); ctx.lineTo(i ? W : 0, PB);
                ctx.closePath(); ctx.clip();
            }
            if (p.photo) ctx.drawImage(cropPhoto(p.photo, p.face, PW, PHH, faceH, headAt), x, PY, w, h);
            else {
                drawFigure(ctx, figures, x + w / 2, PY + 110, 560, p.ath, p.i, { front: true, mirror: i === 0 });
                figureQuestion(ctx, x + w / 2, PY + 110, 560);
            }
            ctx.restore();
        });
        // Phủ xanh trên và dưới để chữ nổi
        ctx.fillStyle = `rgb(${TEAL})`; ctx.fillRect(0, 0, W, PY + 1);
        const top = ctx.createLinearGradient(0, PY, 0, PY + 44);
        top.addColorStop(0, `rgba(${TEAL},1)`); top.addColorStop(1, `rgba(${TEAL},0)`);
        ctx.fillStyle = top; ctx.fillRect(0, PY, W, 44);
        const fade = ctx.createLinearGradient(0, 610, 0, PB);
        fade.addColorStop(0, `rgba(${TEAL},0)`); fade.addColorStop(0.55, `rgba(${TEAL},.72)`); fade.addColorStop(1, `rgba(${TEAL},1)`);
        ctx.fillStyle = fade; ctx.fillRect(0, 610, W, PB - 610 + 1);
        const base = ctx.createLinearGradient(0, PB, 0, FY);
        base.addColorStop(0, `rgb(${TEAL})`); base.addColorStop(1, '#00585B');
        ctx.fillStyle = base; ctx.fillRect(0, PB, W, CH - PB);

        // Đường chéo vàng, mờ dần ở hai đầu
        if (two) {
            const line = ctx.createLinearGradient(0, PY, 0, PB - 40);
            line.addColorStop(0, 'rgba(255,229,59,0)'); line.addColorStop(0.08, GOLD); line.addColorStop(0.72, GOLD); line.addColorStop(1, 'rgba(255,229,59,0)');
            ctx.save();
            ctx.strokeStyle = line; ctx.lineWidth = 9;
            ctx.beginPath(); ctx.moveTo(TOPX, PY); ctx.lineTo(BOTX, PB); ctx.stroke();
            ctx.restore();
        }

        // Logo và tên giải
        drawLogo(ctx, logo, M + 72, 94, 120);
        const title = upper(field('title')), tx = M + 172, tw = W - tx - M;
        const lines = balanceLines(ctx, title, 68, tw, 50);
        lines.forEach((t, i) => write(t, tx, lines.length > 1 ? 84 + i * 58 : 116, { size: lines.length > 1 ? 54 : 68, maxW: tw, fill: GOLD }));

        // Tên từng VĐV: họ và đệm nhỏ, tên gọi thật lớn; đơn vị ở trên.
        // Xếp từ dưới lên theo chiều cao thật của chữ, để dấu (Ẫ, Ử, Ề…) không đè dòng trên; hai VĐV thẳng hàng nhau.
        const GIVEN_Y = 956, nameW = two ? W / 2 - M - 34 : W - M * 2;
        const names = people.map((p, i) => {
            const words = upper(p.ath.name).split(/\s+/);
            // "A. HUY", "C. LAN": giữ một dòng
            const given = words.length === 2 && /^\p{L}{1,2}\.$/u.test(words[0]) ? words.splice(0).join(' ') : words.pop() || '';
            return { x: two && i ? W / 2 + 34 : M, given, family: words.join(' '), club: upper(p.ath.club) };
        });
        const heights = (key, size, min, weight) => names.filter(n => n[key]).map(n => {
            fitCanvasFont(ctx, n[key], nameW, size, min, weight, POSTER);
            return ctx.measureText(n[key]);
        });
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 16 * S; ctx.shadowOffsetY = 4 * S;
        let up = GIVEN_Y - Math.max(...heights('given', 156, 70, 'italic 900').map(b => b.actualBoundingBoxAscent));
        names.forEach(n => write(n.given, n.x - 3, GIVEN_Y, { size: 156, min: 70, maxW: nameW, weight: 'italic 900', fill: GOLD }));
        const fam = heights('family', 64, 34, 'italic 800');
        if (fam.length) {
            const y = up - 12 - Math.max(...fam.map(b => b.actualBoundingBoxDescent));
            names.forEach(n => write(n.family, n.x, y, { size: 64, min: 34, maxW: nameW, weight: 'italic 800' }));
            up = y - Math.max(...fam.map(b => b.actualBoundingBoxAscent));
        }
        ctx.restore();
        names.filter(n => n.club).forEach(({ x, club }) => {
            fitCanvasFont(ctx, club, nameW - 50, 32, 22, '700', POSTER);
            const cw = Math.min(nameW, ctx.measureText(club).width + 46), cy = up - 18 - 48, k = 10;
            const g = ctx.createLinearGradient(x, 0, x + cw, 0);
            g.addColorStop(0, '#FF6B35'); g.addColorStop(1, '#E04E1B');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(x + k, cy); ctx.lineTo(x + cw + k, cy); ctx.lineTo(x + cw, cy + 48); ctx.lineTo(x, cy + 48); ctx.closePath(); ctx.fill();
            write(club, x + 26, cy + 35, { size: 32, min: 22, maxW: nameW - 50 });
        });

        // Cặp / đội và thể thức
        const pairName = entry.label === entry.word ? '' : entry.label.replace(/^CẶP ĐẤU · /, '');
        const stats = [[entry.label.startsWith('CẶP ĐẤU · ') ? 'ĐỘI THI ĐẤU' : entry.word, pairName || '', 300], ['THỂ THỨC', formatName(), 360]].filter(c => c[1]);
        let sx = M;
        stats.forEach(([label, value, width], i) => {
            if (i) { ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(sx - 28, 1040, 2, 96); }
            write(label, sx, 1062, { size: 23, maxW: width, font: TEXT, weight: '600', fill: '#C9FFF8' });
            const m = write(value, sx, 1130, { size: 66, min: 36, maxW: width, fill: i ? '#fff' : GOLD });
            sx += Math.min(width, m.width) + 58;
        });
        drawConfirmStamp(ctx, W - 158, 1082, 92, POSTER);

        // Chân thẻ: thời gian, địa điểm, mã QR
        const foot = ctx.createLinearGradient(0, 0, W, 0);
        foot.addColorStop(0, '#FFE53B'); foot.addColorStop(1, '#FFC21A');
        ctx.fillStyle = foot; ctx.fillRect(0, FY, W, CH - FY);
        const QS = 116, qx = W - M - QS - 10, qy = FY + 8, PX = 470;
        [['THỜI GIAN', field('time'), M, PX - M - 48], ['ĐỊA ĐIỂM', field('place'), PX, qx - PX - 28]].forEach(([label, value, x, maxW]) => {
            write(label, x, 1238, { size: 22, maxW, font: TEXT, fill: '#7A3E00' });
            const rows = balanceLines(ctx, value, 46, maxW, 38).map(t => t.replace(/^\s*·\s*|\s*·\s*$/g, ''));
            rows.forEach((t, i) => write(t, x, 1290 + i * 38 - (rows.length > 1 ? 10 : 0), { size: rows.length > 1 ? 38 : 46, min: 22, maxW, fill: '#00282A' }));
        });
        ctx.fillStyle = 'rgba(0,40,42,.25)'; ctx.fillRect(PX - 26, FY + 26, 2, 104);
        if (window.qrcode) {
            drawQr(ctx, qx, qy, QS);
            centerText(ctx, 'QUÉT XEM TỶ SỐ', qx + QS / 2, qy + QS + 26, { size: 23, maxW: 156, fill: '#00282A', shadow: false });
        }
    }

    // Con dấu "Xác nhận tham gia" như trên thẻ VĐV MLP (VĐV đã vào cặp là đã được BTC duyệt)
    function drawConfirmStamp(ctx, cx, cy, size, family) {
        const r = 164; // vẽ theo cỡ chuẩn rồi co về bán kính size
        const INK = '#C9281C', PAPER = '#FFF8E7';
        const arcText = (text, radius, center, inward) => {
            const chars = [...text];
            const widths = chars.map(c => ctx.measureText(c).width + 2);
            const total = widths.reduce((a, b) => a + b, 0) / radius;
            let a = center + (inward ? total / 2 : -total / 2);
            chars.forEach((c, i) => {
                const half = widths[i] / radius / 2;
                a += inward ? -half : half;
                ctx.save();
                ctx.rotate(a); ctx.translate(0, -radius);
                if (inward) ctx.rotate(Math.PI);
                ctx.fillText(c, 0, 0);
                ctx.restore();
                a += inward ? -half : half;
            });
        };
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(-0.2); ctx.scale(size / r, size / r);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30 * S; ctx.shadowOffsetY = 10 * S;
        ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r - 10, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r - 50, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `700 27px ${family}`;
        arcText('FAST 30 NĂM · 1997 - 2027', r - 31, 0, false);
        arcText('VẬN ĐỘNG VIÊN', r - 31, Math.PI, true);
        // Dấu tích
        const tick = (y, s) => { ctx.beginPath(); ctx.moveTo(-s, y); ctx.lineTo(-s * 0.25, y + s * 0.7); ctx.lineTo(s, y - s * 0.75); ctx.stroke(); };
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 11;
        tick(-76, 22);
        // Dải chữ chính vượt ra ngoài vòng tròn
        canvasRoundRect(ctx, -r - 14, -44, r * 2 + 28, 104, 12);
        ctx.fillStyle = INK; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = PAPER; ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.textBaseline = 'alphabetic';
        ctx.font = `700 34px ${family}`; ctx.fillText('XÁC NHẬN', 0, -6);
        ctx.font = `700 58px ${family}`; ctx.fillText('THAM GIA', 0, 46);
        ctx.restore();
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
        const cards = people.length <= 2;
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
        if (cards) {
            drawPairCard(ctx, { entry, people, logo, figures });
            return { canvas, cutFailed, png: true };
        }
        const BASE = 862; // chân nhóm ảnh, dưới đó là phần chữ
        ctx.fillStyle = `rgb(${MAIN})`; ctx.fillRect(0, 0, W, H);
        if (bg) drawCover(ctx, bg, 0, 0, W, H);
        const framed = real && (!cut || cutFailed);
        if (!real) drawFigureGroup(ctx, figures, people, BASE);
        else if (!framed) drawGroup(ctx, figures, people, BASE);
        drawTeamForeground(ctx, framed ? BASE + 8 : BASE);
        if (framed) drawFramedGrid(ctx, people, BASE - 40);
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
            canvasRoundRect(ctx, qx - 232, qy + 16, 250, QS - 32, 16);
            ctx.fillStyle = `rgb(${NAVY})`; ctx.fill();
            centerText(ctx, 'QUÉT MÃ QR', qx - 118, qy + 56, { size: 36, maxW: 200, shadow: false });
            centerText(ctx, 'Xem lịch đấu, tỷ số', qx - 118, qy + 82, { size: 18, maxW: 206, font: TEXT, weight: 600, shadow: false });
            drawQr(ctx, qx, qy, QS);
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

    async function show(key, canvas, name, myTurn, type = 'image/jpeg') {
        const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('blob'))), type, 0.9));
        const src = await blobToDataUrl(blob); // trình duyệt trong Zalo chỉ nhấn giữ lưu được ảnh dạng data URL
        if (myTurn !== turn) return;
        const el = modal().querySelector(`[data-poster="${key}"]`);
        const file = new File([blob], name, { type });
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
        await renderRaMat(key, { real }).then(async ({ canvas, cutFailed, png }) => {
            await show('raMat', canvas, `Ra-mat-${slug}.${png ? 'png' : 'jpg'}`, myTurn, png ? 'image/png' : 'image/jpeg');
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
