// The editor and its A4 exports share this 1240 × 1754 coordinate system.
function renderPortraitLayout(ctx, data, photo) {
  const w = 1240, h = 1754, margin = 68;
  const paper = "#faf6ed", ink = "#322829", plum = "#692c41", brass = "#a27a49";
  const rule = "#d4c3ad";
  const serif = 'Georgia, "Nirmala UI", serif';
  const sans = '"Segoe UI", "Nirmala UI", sans-serif';
  const [personal, family, expectation, contacts, ...custom] = data.sections;
  const [[, fullName], ...personalRows] = personal.rows;
  const portraitWidth = w * 2 / 5;
  const frame = { x: w - margin - portraitWidth, y: 76, width: portraitWidth, height: h * 2 / 3 };
  const leftWidth = frame.x - margin - 49;

  function font(size, face = sans, weight = 400) {
    ctx.font = `${weight} ${size}px ${face}`;
  }

  function wrap(value, width) {
    const result = [];
    for (const paragraph of value.split("\n")) {
      let line = "";
      for (const word of paragraph.trim().split(/\s+/)) {
        const next = line ? line + " " + word : word;
        if (line && ctx.measureText(next).width > width) {
          result.push(line);
          line = word;
        } else line = next;
      }
      result.push(line);
    }
    return result;
  }

  function heading(title, y, width, size, x = margin) {
    if (!title.trim()) return;
    font(size, serif);
    const metrics = ctx.measureText(title);
    const padding = 19;
    const pillWidth = Math.min(width, metrics.width + padding * 2);
    const pillX = x + (width - pillWidth) / 2;
    const top = y - metrics.actualBoundingBoxAscent - 9;
    const height = y + metrics.actualBoundingBoxDescent + 9 - top;
    ctx.fillStyle = rule;
    ctx.fillRect(x, top + height / 2, width, 1);
    ctx.beginPath();
    ctx.roundRect(pillX, top, pillWidth, height, height / 2);
    ctx.fillStyle = plum;
    ctx.fill();
    ctx.fillStyle = paper;
    ctx.fillText(title, pillX + padding, y, pillWidth - padding * 2);
  }

  // Measure with the same widths and fonts used for the final paint pass.
  function rows(entries, y, width, labelWidth, size, gap, paint) {
    const leading = size * 1.3;
    for (const [label, value] of entries) {
      if (!label.trim() && !value.trim()) continue;
      font(size * 0.87, sans, 600);
      const labels = wrap(label, labelWidth - 18);
      ctx.fillStyle = "#704f50";
      if (paint) labels.forEach((s, i) => ctx.fillText(s, margin, y + i * leading, labelWidth - 18));
      font(size);
      const values = wrap(value, width - labelWidth);
      ctx.fillStyle = ink;
      if (paint) values.forEach((s, i) => ctx.fillText(s, margin + labelWidth, y + i * leading, width - labelWidth));
      y += Math.max(labels.length, values.length) * leading + gap;
    }
    return y;
  }

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  // Mirror a stepped brass corner around the page and the narrower portrait mount.
  function corner(x, y, dx, dy, arm) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dx, dy);
    ctx.strokeStyle = brass;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, arm);
    ctx.lineTo(0, arm * 0.23);
    ctx.lineTo(arm * 0.23, arm * 0.23);
    ctx.lineTo(arm * 0.23, 0);
    ctx.lineTo(arm, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = plum;
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.strokeRect(30, 30, w - 60, h - 60);
  for (const dx of [1, -1]) {
    for (const dy of [1, -1]) {
      corner(dx === 1 ? 34 : w - 34, dy === 1 ? 34 : h - 34, dx, dy, 58);
    }
  }

  const { x, y, width, height } = frame;
  ctx.fillStyle = "#fffdf6";
  ctx.fillRect(x - 9, y - 9, width + 18, height + 18);
  ctx.strokeStyle = plum;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 9, y - 9, width + 18, height + 18);
  for (const dx of [1, -1]) {
    for (const dy of [1, -1]) {
      corner(dx === 1 ? x - 15 : x + width + 15, dy === 1 ? y - 15 : y + height + 15, dx, dy, 42);
    }
  }
  ctx.fillStyle = "#e6dbce";
  ctx.fillRect(x, y, width, height);
  if (photo) {
    ctx.imageSmoothingQuality = "high";
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
    const sw = width / scale, sh = height / scale;
    ctx.drawImage(photo, (photo.naturalWidth - sw) / 2, (photo.naturalHeight - sh) * 0.2,
      sw, sh, x, y, width, height);
  }
  ctx.strokeStyle = "#715746";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  const prayerCenter = margin + leftWidth / 2;
  drawGoldGanesh(ctx, prayerCenter, 41, 83);
  font(22);
  ctx.fillStyle = plum;
  ctx.textAlign = "center";
  ctx.fillText(data.invocation, prayerCenter, 155, leftWidth);
  ctx.textAlign = "left";
  const [, name, community] = fullName.trim().match(/^(.*?)(?:\s*(\([^()]+\)))?$/);
  font(70, serif);
  ctx.fillText(name, margin - 2, 236, leftWidth);
  font(24);
  ctx.fillStyle = ink;
  if (community) ctx.fillText(community, margin, 274, leftWidth);

  function mainSections(size, paint) {
    if (paint) heading(personal.title, 328, leftWidth, 36);
    const afterPersonal = rows(personalRows, 386, leftWidth, 216, size, 8, paint);
    let cursor = afterPersonal;
    for (const section of [family, ...custom]) {
      if (!section.title.trim() && !section.rows.some(row => row[0].trim() || row[1].trim())) continue;
      if (section.title.trim()) {
        if (paint) heading(section.title, cursor + 1.3 * size, leftWidth, Math.min(36, size * 1.5));
        cursor += 3.5 * size;
      }
      cursor = rows(section.rows, cursor, leftWidth, 216, size, Math.min(8, size * 0.32), paint);
    }
    return cursor;
  }
  const footerLabel = 155;
  let footerSize = 25;
  let footerRowsHeight = rows(expectation.rows, 0, leftWidth, footerLabel, footerSize, 0, false);
  while (footerSize > 8 && footerRowsHeight > 360) {
    footerSize -= 0.5;
    footerRowsHeight = rows(expectation.rows, 0, leftWidth, footerLabel, footerSize, 0, false);
  }
  const footerTop = h - 57 - 75 - footerRowsHeight;
  let mainSize = 26;
  while (mainSize > 8 && mainSections(mainSize, false) > footerTop - 15) mainSize -= 0.5;
  mainSections(mainSize, true);
  heading(expectation.title, footerTop + 23, leftWidth, 35);
  rows(expectation.rows, footerTop + 75, leftWidth, footerLabel, footerSize, 0, true);

  const contactHeading = y + height + 65;
  heading(contacts.title, contactHeading, width, 32, x);
  function contactList(size, paint) {
    let top = contactHeading + 32;
    const inset = 6, innerWidth = width - inset * 2;
    let first = true;
    for (const [label, value, showLabel] of contacts.rows) {
      if (showLabel && !label.trim() && !value.trim()) continue;
      const displayValue = showLabel && label.trim() ? [label.trim(), value.trim()].filter(Boolean).join(": ") : value;
      const parts = displayValue.match(/^(.*?)\s+[-–—]\s+([+\d\u0966-\u096f][\d\u0966-\u096f ()-]*)$/u);
      const phone = parts ? parts[2].trim() : "";
      font(size);
      const phoneWidth = ctx.measureText(phone).width;
      const inline = phone && phoneWidth < innerWidth * 0.46;
      const nameWidth = inline ? innerWidth - phoneWidth - 20 : innerWidth;
      const nameLines = wrap(parts ? parts[1] : displayValue, nameWidth);
      if (paint) {
        if (!first) {
          ctx.fillStyle = rule;
          ctx.fillRect(x, top, width, 1);
        }
        ctx.fillStyle = ink;
      }
      first = false;
      let baseline = top + size * 1.5;
      if (paint && inline) ctx.fillText(phone, x + width - inset - phoneWidth, baseline, phoneWidth);
      for (const line of nameLines) {
        if (paint) ctx.fillText(line, x + inset, baseline, nameWidth);
        baseline += size * 1.24;
      }
      if (phone && !inline) {
        if (paint) ctx.fillText(phone, x + inset, baseline, innerWidth);
        baseline += size * 1.24;
      }
      top = baseline + 8;
    }
    return top;
  }
  let contactSize = 26;
  while (contactSize > 8 && contactList(contactSize, false) > h - 48) contactSize -= 0.5;
  contactList(contactSize, true);
  ctx.restore();
}
