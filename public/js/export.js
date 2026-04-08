/**
 * export.js
 * Buku Register Administrasi Desa — Karang Sengon
 * Handles: Export PDF, Export Excel, Backup JSON, Restore JSON, Print
 * Fix: dropdown tidak jalan karena event listener dipasang ke div wrapper,
 *      sekarang langsung ke elemen yang diklik user
 */

var BRExport = (function () {
  'use strict';

  // ── Export PDF ────────────────────────────────────────────
  function doExportPDF() {
    var book      = BRApp.getActiveBookDef();
    var rows      = BRApp.getTableData()[BRApp.getActiveBook()];
    var desaInfo  = BRApp.getDesaInfo();

    var doc = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    var pw  = doc.internal.pageSize.width;
    var ph  = doc.internal.pageSize.height;

    doc.setFontSize(11); doc.setFont('helvetica', 'bold');
    doc.text('BUKU REGISTER ADMINISTRASI DESA', pw / 2, 14, { align: 'center' });

    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.text(
      'Desa ' + desaInfo.desa + ' | Kec. ' + desaInfo.kecamatan +
      ' | Kab. ' + desaInfo.kabupaten + ' | Prov. ' + desaInfo.provinsi +
      ' | TA ' + desaInfo.tahun,
      pw / 2, 20, { align: 'center' }
    );

    doc.setFontSize(10); doc.setFont('helvetica', 'bold');
    doc.text(book.kode + ' - ' + book.judul, 14, 28);

    var editableCols = book.cols.filter(function (c) { return c.k !== 'no'; });
    var head = [['NO'].concat(editableCols.map(function (c) { return c.l; }))];
    var body = rows.map(function (row, i) {
      return [String(i + 1)].concat(editableCols.map(function (c) { return row[c.k] || ''; }));
    });

    doc.autoTable({
      head: head, body: body, startY: 32,
      styles        : { fontSize: 8, cellPadding: 2.5, valign: 'top', overflow: 'linebreak' },
      headStyles    : { fillColor: [26, 60, 94], textColor: 255, fontStyle: 'bold', fontSize: 8 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles  : { 0: { halign: 'center', cellWidth: 12 } },
      margin        : { left: 14, right: 14 }
    });

    var pageCount = doc.internal.getNumberOfPages();
    for (var i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(7); doc.setFont('helvetica', 'normal');
      doc.text('Dicetak: ' + new Date().toLocaleDateString('id-ID'), 14, ph - 6);
      doc.text('Hal ' + i + ' dari ' + pageCount, pw - 14, ph - 6, { align: 'right' });
    }

    doc.save(book.kode.replace('.', '_') + '_' + desaInfo.desa + '_' + desaInfo.tahun + '.pdf');
    BRUI.showToast('✅ PDF berhasil diunduh!');
  }

  // ── Export Excel ──────────────────────────────────────────
  function doExportExcel() {
    var BOOKS     = BRApp.getBOOKS();
    var tableData = BRApp.getTableData();
    var desaInfo  = BRApp.getDesaInfo();
    var wb        = window.XLSX.utils.book_new();

    BOOKS.forEach(function (book) {
      var rows         = tableData[book.id];
      var editableCols = book.cols.filter(function (c) { return c.k !== 'no'; });
      var sheetData = [
        ['BUKU REGISTER ADMINISTRASI DESA'],
        ['Desa: ' + desaInfo.desa, 'Kecamatan: ' + desaInfo.kecamatan,
         'Kab/Kota: ' + desaInfo.kabupaten, 'Provinsi: ' + desaInfo.provinsi,
         'TA: ' + desaInfo.tahun],
        [book.kode + ' - ' + book.judul],
        [],
        ['NO'].concat(editableCols.map(function (c) { return c.l; }))
      ];
      rows.forEach(function (row, i) {
        sheetData.push([String(i + 1)].concat(editableCols.map(function (c) { return row[c.k] || ''; })));
      });
      var ws = window.XLSX.utils.aoa_to_sheet(sheetData);
      ws['!cols'] = [{ wch: 6 }].concat(editableCols.map(function (c) {
        return { wch: (c.k === 'tentang' || c.k === 'uraian') ? 40 : 22 };
      }));
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: editableCols.length } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: editableCols.length } }
      ];
      window.XLSX.utils.book_append_sheet(wb, ws, book.kode.replace('.', '_'));
    });

    window.XLSX.writeFile(wb, 'BukuRegister_' + desaInfo.desa + '_' + desaInfo.tahun + '.xlsx');
    BRUI.showToast('✅ Excel berhasil diunduh! (semua 6 buku dalam 1 file)');
  }

  // ── Backup JSON ───────────────────────────────────────────
  function doBackupJSON() {
    var desaInfo  = BRApp.getDesaInfo();
    var tableData = BRApp.getTableData();
    var blob = new Blob(
      [JSON.stringify({ desaInfo: desaInfo, tableData: tableData }, null, 2)],
      { type: 'application/json' }
    );
    var a = document.createElement('a');
    a.href     = URL.createObjectURL(blob);
    a.download = 'BukuRegister_' + desaInfo.desa + '_' + desaInfo.tahun + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    BRUI.showToast('✅ Backup JSON berhasil diunduh!');
  }

  // ── Restore JSON ──────────────────────────────────────────
  function doRestoreJSON(e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (evt) {
      try {
        var p         = JSON.parse(evt.target.result);
        var desaInfo  = BRApp.getDesaInfo();
        var tableData = BRApp.getTableData();
        var activeYear = BRApp.getActiveYear();
        if (p.desaInfo)  Object.assign(desaInfo, p.desaInfo);
        if (p.tableData) Object.assign(tableData, p.tableData);
        BRApp.setIsWriting(true);
        Promise.all([
          db.ref('desaInfo').set(desaInfo),
          db.ref('data/' + activeYear + '/tableData').set(tableData)
        ]).then(function () {
          BRApp.setIsWriting(false);
          BRUI.renderAll();
          BRUI.showToast('✅ Data berhasil di-restore!');
        }).catch(function (err) {
          BRApp.setIsWriting(false);
          BRUI.showToast('❌ Gagal sync: ' + err.message);
        });
      } catch (err) {
        BRUI.showToast('❌ File tidak valid!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  // ── Tutup semua dropdown ──────────────────────────────────
  function closeAll() {
    var dd = document.getElementById('exportDropdown');
    var sd = document.getElementById('settingsDropdown');
    if (dd) dd.classList.remove('open');
    if (sd) sd.classList.remove('open');
  }

  // ── Init ─────────────────────────────────────────────────
  function init() {
    var btnMenu  = document.getElementById('btnExportMenu');
    var dropdown = document.getElementById('exportDropdown');

    // Toggle dropdown export — klik di mana saja di btnExportMenu
    if (btnMenu && dropdown) {
      btnMenu.addEventListener('click', function (e) {
        e.stopPropagation();
        var sd = document.getElementById('settingsDropdown');
        if (sd) sd.classList.remove('open');
        dropdown.classList.toggle('open');
      });
      dropdown.addEventListener('click', function (e) { e.stopPropagation(); });
    }

    // Tutup saat klik di luar
    document.addEventListener('click', closeAll);

    // Bind tombol-tombol
    var btnPDF   = document.getElementById('btnExportPDF');
    var btnXLS   = document.getElementById('btnExportExcel');
    var btnPrint = document.getElementById('btnPrint');
    var btnBack  = document.getElementById('btnBackupJSON');
    var fileRest = document.getElementById('importFile');

    if (btnPDF)   btnPDF.addEventListener('click',    function (e) { e.stopPropagation(); doExportPDF();   closeAll(); });
    if (btnXLS)   btnXLS.addEventListener('click',    function (e) { e.stopPropagation(); doExportExcel(); closeAll(); });
    if (btnPrint) btnPrint.addEventListener('click',  function (e) { e.stopPropagation(); window.print();  closeAll(); });
    if (btnBack)  btnBack.addEventListener('click',   function (e) { e.stopPropagation(); doBackupJSON();  closeAll(); });
    if (fileRest) fileRest.addEventListener('change', doRestoreJSON);
  }

  return {
    init          : init,
    doExportPDF   : doExportPDF,
    doExportExcel : doExportExcel,
    doBackupJSON  : doBackupJSON
  };

})();
