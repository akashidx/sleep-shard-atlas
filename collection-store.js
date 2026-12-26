// Merge one explicit choice with the newest saved set. In-memory choices survive failed writes.
(() => {
  'use strict';
  window.AtlasCollection = function createCollection(key, valid, status, label) {
    const rescueKey = key + '.recovery';
    const pending = new Map();
    let last = new Set();
    function notice(message, original) {
      status.hidden = !message;
      status.textContent = message;
      if (original == null) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '下载原始记录';
      btn.onclick = () => {
        const data = JSON.stringify({category:label, original}, null, 2);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([data], {type:'application/json'}));
        const name='眠岛手记-'+label+'-原始记录';
      a.download = (window.AtlasLocale?.filename?.(name)||name)+'.json';
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      };
      status.append(' ', btn);
    }
    function read(save) {
      let raw, backup, broken = false;
      try {
        raw = localStorage.getItem(key);
        backup = localStorage.getItem(rescueKey);
        let values = [];
        if (raw !== null) {
          try {
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) broken = true;
            else for (const id of parsed) {
              if ((typeof id === 'string' || Number.isSafeInteger(id)) && valid(String(id))) values.push(String(id));
              else broken = true;
            }
          } catch { broken = true; }
        }
        last = new Set(values);
      } catch {
        raw = undefined;
      }
      for (const [id, selected] of pending) {
        if (selected) last.add(id);
        else last.delete(id);
      }
      if (save && raw !== undefined) {
        try {
          if (broken) {
            if (backup !== null && backup !== raw) throw Error('已有另一份原始记录');
            if (backup === null) localStorage.setItem(rescueKey, raw);
            backup = raw;
          }
          if (localStorage.getItem(key) !== raw) throw Error('记录已更新');
          localStorage.setItem(key, JSON.stringify([...last]));
          pending.clear();
          broken = false;
        } catch { /* Keep pending choices until a later user edit succeeds. */ }
      }
      if (pending.size || raw === undefined) {
        notice(label + '未能保存。当前修改仅在本页有效，请检查存储权限和剩余空间。', broken ? raw : backup);
      } else if (broken) {
        notice(label + '部分记录无法识别。下次修改时会先备份原始记录。', raw);
      } else if (backup != null) {
        notice('已保留' + label + '的原始记录，建议下载核对。', backup);
      } else notice('');
      return new Set(last);
    }
    return {
      load: () => read(false),
      set(id, selected) {
        if (!valid(id)) throw RangeError('未知条目');
        pending.set(id, selected);
        return read(true);
      }
    };
  };
})();
