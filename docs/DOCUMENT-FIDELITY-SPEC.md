# AKSARADOC — DOCUMENT FIDELITY & EXTENSIBILITY UPGRADE

## 1. ROLE

Bertindaklah sebagai Senior Software Engineer, Rich Text Editor
Architect, dan Document Rendering Engineer yang berpengalaman dengan:

- React 19
- TypeScript
- Tiptap 3
- ProseMirror
- HTML parsing and serialization
- CSS document formatting
- Rich text editor architecture
- Document pagination
- Print rendering
- DOCX interoperability
- Reusable npm library architecture
- Automated regression testing

Project ini adalah AksaraDoc, sebuah rich text document editor
berbasis React dan Tiptap yang didistribusikan sebagai npm package
dan standalone browser editor.

Package name:

@desainkode/aksaradoc

Tujuan pengembangan ini adalah meningkatkan AksaraDoc menjadi
general-purpose document editor yang reliable, extensible,
maintainable, dan siap diintegrasikan ke berbagai aplikasi bisnis.

Seluruh implementasi harus bersifat generik dan reusable.

Jangan membuat implementasi yang terikat pada nama perusahaan,
institusi, jenis bisnis, database, backend, atau aplikasi tertentu.


============================================================
2. PRIMARY OBJECTIVES
============================================================

Fokus utama pengembangan:

1. HTML round-trip fidelity.
2. Advanced table formatting and preservation.
3. CSS style preservation.
4. Custom HTML attribute preservation.
5. Custom node and extension support.
6. Dynamic template compatibility.
7. Protected placeholder and locked content.
8. External editor control API.
9. Configurable ribbon and toolbar.
10. Header and footer interoperability.
11. Pagination and print consistency.
12. HTML source editing.
13. Import compatibility reporting.
14. Backward compatibility.
15. Automated regression testing.
16. Performance and security.
17. Developer experience and documentation.

Prinsip utama:

Dokumen yang diimpor ke dalam editor, kemudian disimpan kembali
tanpa perubahan oleh pengguna, harus mempertahankan isi, struktur
semantik, format, dan tampilan visual sejauh kemampuan format
dan fitur yang didukung.

Unsupported content tidak boleh hilang secara diam-diam.

Jika suatu fitur belum dapat direpresentasikan oleh editor,
sistem harus menyediakan mekanisme preservation yang aman,
warning yang jelas, atau fallback yang dapat dikendalikan
oleh aplikasi pengguna.


============================================================
3. MANDATORY INITIAL AUDIT
============================================================

Sebelum melakukan perubahan kode, pelajari seluruh arsitektur
project yang relevan.

Periksa minimal:

- package.json
- README.md
- CHANGELOG.md
- AUDIT.md
- DESIGN.md
- PRD.md
- tsconfig.json
- vite.config.ts
- src/library.ts
- src/browser.tsx
- src/editor/AksaraDoc.tsx
- src/editor/documentNodes.ts
- src/editor/formatting.ts
- src/editor/tableFormat.ts
- src/editor/pagination.ts
- src/editor/runningParts.ts
- src/editor/documentFile.ts
- src/editor/workspace.*
- src/editor/components/
- src/editor/word/
- types/index.d.ts
- scripts/
- tests yang tersedia
- seluruh extension dan plugin terkait

Sesuaikan daftar tersebut dengan struktur project aktual.

Identifikasi:

- Public API saat ini.
- Internal editor API.
- Document schema.
- Registered Tiptap extensions.
- ProseMirror node definitions.
- HTML parse rules.
- HTML serialization rules.
- CSS parsing rules.
- Table schema.
- Header/footer architecture.
- Document persistence format.
- Pagination algorithm.
- Print pipeline.
- DOCX import/export pipeline.
- Clipboard processing.
- Security and sanitization.
- Standalone browser integration.
- Existing test coverage.
- Existing backward compatibility guarantees.

Jangan mengasumsikan suatu fitur belum tersedia sebelum
memeriksa implementasinya.

Jika fitur sudah tersedia tetapi belum lengkap, tingkatkan
implementasi existing.

Hindari membuat sistem paralel yang menduplikasi fungsi
yang sudah ada.

Buat dokumen:

docs/document-fidelity-audit.md

Isi dokumen:

- Current architecture.
- Existing capabilities.
- Confirmed limitations.
- Reproduction steps.
- Root cause analysis.
- Affected files.
- Proposed architecture.
- Compatibility impact.
- Implementation phases.
- Testing strategy.

Setelah audit selesai, lanjutkan implementasi secara bertahap.
Jangan berhenti hanya pada laporan atau rekomendasi.


============================================================
4. ARCHITECTURAL CONSTRAINTS
============================================================

Pertahankan karakter AksaraDoc sebagai reusable npm library.

Wajib:

- Gunakan TypeScript strict typing.
- Pertahankan React compatibility.
- Pertahankan standalone browser support.
- Pertahankan existing public API.
- Pertahankan existing saved document compatibility.
- Pertahankan existing JSON document compatibility.
- Pertahankan existing HTML input/output.
- Pertahankan existing DOCX functionality.
- Pertahankan existing editor features.
- Pertahankan existing undo/redo behavior.
- Pertahankan existing keyboard shortcuts.
- Pertahankan existing read-only behavior.

Jangan:

- Melakukan rewrite seluruh editor tanpa kebutuhan teknis.
- Menghapus fitur existing untuk menyederhanakan implementasi.
- Mengubah public API secara breaking tanpa alasan kuat.
- Menambahkan business logic spesifik aplikasi.
- Mengikat editor ke backend tertentu.
- Mengikat editor ke authentication tertentu.
- Mengikat editor ke database tertentu.
- Menambahkan global CSS yang memengaruhi aplikasi pengguna.
- Memodifikasi prototype browser secara global.
- Menggunakan dangerouslySetInnerHTML untuk konten
  yang belum disanitasi.
- Menggunakan eval atau new Function untuk memproses
  template pengguna.
- Melakukan npm publish.
- Melakukan git push.
- Menaikkan versi package tanpa instruksi eksplisit.

Gunakan dependency tambahan hanya jika benar-benar diperlukan.

Prioritaskan reuse Tiptap dan ProseMirror API yang sudah
tersedia dalam project.

Pastikan setiap perubahan dapat digunakan dalam mode:

- React component.
- Embedded editor.
- Standalone editor.
- Controlled editor.
- Uncontrolled editor.
- Read-only editor.


============================================================
5. PHASE 1 — HTML ROUND-TRIP FIDELITY
============================================================

Implementasikan mekanisme HTML import dan export yang mampu
mempertahankan struktur dan format dokumen secara konsisten.

Required behavior:

HTML input
→ sanitize
→ parse
→ internal document model
→ edit
→ serialize
→ HTML output

Contoh input:

<p style="font-size:11pt;line-height:1.15;
margin-bottom:4px;text-align:justify">
  Example document content
</p>

Setelah proses import dan export tanpa editing,
seluruh supported style harus tetap memiliki efek visual
yang ekuivalen.

Gunakan semantic equivalence sebagai dasar pengujian.

Tidak perlu mempertahankan urutan atribut, whitespace HTML,
atau bentuk string HTML secara byte-for-byte jika hasil
semantik dan visualnya tetap sama.

Implementasikan:

- Consistent HTML parser.
- Consistent HTML serializer.
- Canonical style normalization.
- Attribute preservation.
- Inline formatting preservation.
- Block formatting preservation.
- Nested formatting preservation.
- Empty paragraph preservation.
- Whitespace preservation sesuai konteks.
- Non-breaking space preservation.
- Explicit line break preservation.
- Ordered list numbering preservation.
- Nested list preservation.
- Heading preservation.
- Horizontal rule preservation.
- Supported custom node preservation.

Pastikan editor tidak menambahkan style default ke dokumen
yang mengubah layout secara tidak diperlukan.

Bedakan antara:

- Style yang berasal dari dokumen.
- Style default editor.
- Style presentation untuk UI editor.
- Style khusus tampilan print.

Style editor internal tidak boleh bocor ke hasil export HTML.

Periksa dan tangani perbedaan antara HTML yang valid,
HTML fragment, dan full HTML document.

Dukung import dari:

- HTML fragment.
- Full HTML document.
- Clipboard.
- HTML yang dihasilkan rich text editor lain.
- HTML yang dihasilkan office application, sejauh didukung.


============================================================
6. PHASE 2 — CSS STYLE PRESERVATION ENGINE
============================================================

Buat atau tingkatkan shared CSS style processing layer.

Hindari implementasi parsing CSS berbeda-beda di setiap node.

Gunakan centralized style utilities untuk:

- Parsing.
- Validation.
- Normalization.
- Merging.
- Serialization.
- Unit handling.
- Supported style detection.

Pertahankan properti yang aman dan relevan.

Typography:

- font-family
- font-size
- font-weight
- font-style
- font-variant
- text-decoration
- text-transform
- color
- background-color
- line-height
- letter-spacing
- word-spacing
- vertical-align

Paragraph and block:

- text-align
- text-indent
- direction
- white-space
- overflow-wrap
- word-break

Spacing:

- margin
- margin-top
- margin-right
- margin-bottom
- margin-left
- padding
- padding-top
- padding-right
- padding-bottom
- padding-left

Dimensions:

- width
- min-width
- max-width
- height
- min-height
- max-height
- box-sizing

Borders:

- border
- border-top
- border-right
- border-bottom
- border-left
- border-width
- border-style
- border-color
- border-collapse
- border-spacing

Pagination:

- break-before
- break-after
- break-inside
- page-break-before
- page-break-after
- page-break-inside
- orphans
- widows

Lists:

- list-style-type
- list-style-position
- start
- reversed
- type

Supported measurement units:

- px
- pt
- cm
- mm
- in
- em
- rem
- %
- unitless values jika valid untuk properti tersebut

Jangan mengubah semua ukuran ke pixel secara permanen.

Pertahankan unit asli ketika memungkinkan.

Contoh:

width: 35%

tetap memiliki makna 35% setelah export.

font-size: 11pt

tetap memiliki makna 11pt setelah export.

Implementasikan style merging yang tidak menghapus style lain
ketika pengguna hanya mengubah satu properti.

Contoh:

Input:

<p style="font-size:11pt;margin-bottom:6pt;text-align:left">

User mengubah alignment menjadi center.

Expected output:

<p style="font-size:11pt;margin-bottom:6pt;text-align:center">

Gunakan CSS parsing yang memahami deklarasi, shorthand,
longhand, nilai yang mengandung tanda baca, dan validasi unit.

Jangan mengandalkan split string sederhana sebagai satu-satunya
mekanisme CSS parsing.

Pastikan style tidak menjadi jalur XSS, external tracking,
atau arbitrary resource loading.


============================================================
7. PHASE 3 — ADVANCED TABLE ENGINE
============================================================

Audit dan tingkatkan seluruh table implementation.

Pastikan HTML table dapat diimpor, diedit, dan diekspor
dengan fidelity yang tinggi.

Dukung struktur berikut:

- table
- caption
- colgroup
- col
- thead
- tbody
- tfoot
- tr
- th
- td

Preserve:

- colspan
- rowspan
- scope
- width
- height
- column width
- row height
- table width
- cell width
- cell padding
- cell background
- cell vertical alignment
- cell horizontal alignment
- table alignment
- table layout
- border collapse
- border spacing
- border style
- border color
- border thickness
- individual cell borders

Dukung:

- Fixed table layout.
- Automatic table layout.
- Percentage-based column width.
- Absolute column width.
- Mixed measurement units.
- Borderless tables.
- Nested tables jika didukung schema.
- Merged cells.
- Header rows.
- Repeated table headers during printing.
- Configurable row splitting.
- Keep table rows together.
- Multiple paragraphs in a cell.
- Lists in a cell.
- Images in a cell.
- Custom supported content in a cell.

Contoh dokumen pengujian:

<table style="width:100%;border-collapse:collapse;
table-layout:fixed">
  <colgroup>
    <col style="width:30%">
    <col style="width:5%">
    <col style="width:65%">
  </colgroup>
  <tbody>
    <tr>
      <td style="border:1px solid #000;padding:4px">
        Name
      </td>
      <td style="border:1px solid #000;text-align:center">
        :
      </td>
      <td style="border:1px solid #000;padding:4px">
        {{name}}
      </td>
    </tr>
  </tbody>
</table>

Expected behavior:

- Table tetap memiliki tiga kolom.
- Lebar tetap 30%, 5%, dan 65%.
- Border tetap terlihat.
- Padding tetap dipertahankan.
- Placeholder tetap utuh.
- Tidak muncul border tambahan.
- Tidak berubah menjadi tabel dengan lebar merata.
- Tidak muncul default spacing yang tidak diperlukan.

Pastikan operasi berikut tidak merusak formatting:

- Insert row.
- Delete row.
- Insert column.
- Delete column.
- Merge cells.
- Split cells.
- Resize column.
- Copy/paste table.
- Undo/redo.
- Import/export.
- Page pagination.

Gunakan satu sumber kebenaran untuk model ukuran kolom
dan definisikan aturan precedence antara colgroup, cell style,
HTML width attribute, dan internal column metadata.

Jangan menimpa percentage width dengan data-colwidth berbasis
pixel tanpa kebutuhan yang jelas.

Jika resize dilakukan pengguna, tentukan strategi konversi
dan preservation unit yang konsisten.

Pertahankan format pada sel yang tidak diubah.


============================================================
8. PHASE 4 — CUSTOM HTML ATTRIBUTES AND NODES
============================================================

Tambahkan API generik untuk mendukung custom attributes
dan custom document elements.

Contoh penggunaan yang diharapkan:

<AksaraDoc
  allowedAttributes={{
    div: ["data-block", "data-reference"],
    span: ["data-variable"],
    p: ["data-section"]
  }}
/>

API final boleh disesuaikan dengan arsitektur aktual.

Dukung safe preservation untuk:

- data-* yang diizinkan.
- aria-* yang relevan.
- id yang aman.
- class yang diizinkan.
- title.
- lang.
- dir.
- Custom semantic attributes.

Jangan mengizinkan seluruh atribut secara otomatis.

Gunakan configurable allowlist dengan validation rules.

Implementasikan custom node registration untuk elemen
yang memiliki makna khusus.

Contoh:

<div data-block="company-logo"></div>

<div data-block="signature"></div>

<span data-variable="customer.name"></span>

<div data-reference="document-footer"></div>

Editor harus dapat:

- Mengenali node.
- Menampilkan representasi visual.
- Mempertahankan attribute.
- Menyediakan NodeView.
- Menentukan editable behavior.
- Menentukan draggable behavior.
- Menentukan selectable behavior.
- Menentukan serialization behavior.
- Export kembali ke HTML yang valid.

Gunakan Tiptap node extension atau ProseMirror NodeView
sesuai kebutuhan.

Sediakan fallback untuk unsupported node:

- Preserve as safe opaque content.
- Show compatibility warning.
- Reject import jika strict mode aktif.

Opaque content tidak boleh menjalankan script,
memuat resource eksternal tanpa izin,
atau merender HTML berbahaya.

Jangan membuat arbitrary raw HTML node yang mengabaikan
mekanisme security.


============================================================
9. PHASE 5 — EXTENSIBLE PLUGIN ARCHITECTURE
============================================================

Tambahkan kemampuan menggunakan custom Tiptap extensions
dari aplikasi pengguna.

Contoh API:

<AksaraDoc
  extensions={[
    CustomPlaceholderExtension,
    CustomBlockExtension,
    CustomPageBreakExtension,
    CustomFormattingExtension
  ]}
/>

Dukung extension untuk:

- Nodes.
- Marks.
- Commands.
- Keyboard shortcuts.
- Input rules.
- Paste rules.
- ProseMirror plugins.
- NodeViews.
- Custom formatting.
- Custom serialization.
- Custom document validation.

Pastikan:

- Tidak terjadi duplicate extension registration.
- Tidak terjadi duplicate ProseMirror instance.
- Extension conflict memiliki warning yang jelas.
- Built-in extension tetap tersedia secara default.
- Extension ordering memiliki aturan yang terdokumentasi.
- Extension additions tidak menyebabkan editor dibuat ulang
  pada setiap React render.
- Perubahan schema ditangani secara eksplisit.
- Custom extension dapat digunakan tanpa melakukan fork library.

Pertimbangkan API seperti:

<AksaraDoc
  extensions={customExtensions}
  extensionOptions={{
    table: {},
    image: {},
    paragraph: {}
  }}
/>

Jika terdapat built-in extension dengan nama yang sama,
sediakan mekanisme override yang eksplisit dan aman.

Audit dependency packaging agar extension eksternal dapat
menggunakan versi Tiptap dan ProseMirror yang kompatibel.

Periksa:

- peerDependencies.
- dependencies.
- bundler external configuration.
- ESM compatibility.
- CommonJS compatibility.
- Standalone bundle compatibility.

Dokumentasikan versi yang didukung.


============================================================
10. PHASE 6 — DYNAMIC TEMPLATE AND PLACEHOLDER SUPPORT
============================================================

Implementasikan generic template integration layer.

Fitur ini harus bersifat optional.

Jangan membuat AksaraDoc bergantung pada satu template engine.

Dukung kemampuan preservation untuk sintaks seperti:

{{name}}

{{customer.address}}

{{invoice.number}}

{{#items}}
  {{description}}
{{/items}}

{{^items}}
  No items available
{{/items}}

${variable}

[[variable]]

Sediakan konfigurasi custom delimiter.

Contoh API konseptual:

<AksaraDoc
  template={{
    enabled: true,
    delimiters: ["{{", "}}"],
    protectVariables: true,
    preserveSections: true
  }}
/>

Implementasikan:

- Inline placeholder node.
- Block placeholder node.
- Opening section marker.
- Closing section marker.
- Inverse section marker.
- Custom token registration.
- Configurable placeholder display label.
- Placeholder category.
- Placeholder description.
- Placeholder insertion command.
- Placeholder search.
- Placeholder validation.
- Placeholder serialization.

Placeholder dapat ditampilkan sebagai chip atau token visual.

Contoh:

[Customer Name]

Ketika diekspor:

{{customer.name}}

Required behavior:

- Placeholder tidak terpecah oleh text formatting.
- Placeholder tidak berubah menjadi HTML entity yang salah.
- Placeholder dapat dihapus sebagai satu unit.
- Placeholder dapat disalin.
- Placeholder dapat ditempel.
- Placeholder dapat dipindahkan.
- Placeholder tetap tersedia setelah undo/redo.
- Placeholder tetap tersedia dalam JSON.
- Placeholder tetap tersedia dalam HTML.
- Placeholder tetap tersedia dalam table cell.
- Placeholder tetap tersedia dalam header/footer.

Tangani section yang membungkus:

- Paragraph.
- Multiple blocks.
- Table.
- Table row.
- List.
- List item.
- Nested section.

Perhatikan bahwa HTML parser browser dapat memindahkan
atau menghapus teks yang berada di antara elemen tabel
dan struktur HTML tertentu.

Jangan menyerahkan sintaks template kompleks langsung
ke DOM parser tanpa preprocessing yang sesuai.

Gunakan tokenization atau intermediate representation
sebelum melakukan HTML parsing jika diperlukan.

Pastikan marker dapat dikembalikan pada posisi semantik
yang benar ketika serialization.

Jika struktur tertentu belum dapat direpresentasikan
dengan aman dalam visual editor:

- Berikan compatibility warning.
- Pertahankan source asli.
- Sediakan safe fallback ke source mode.
- Jangan menghapus marker.
- Jangan mengubah kondisi menjadi konten statis.

Template preservation dan template execution harus
menjadi dua tanggung jawab yang terpisah.

Editor tidak boleh mengeksekusi expression arbitrary
atau template code yang tidak dipercaya.

Aplikasi pengguna boleh memasang template renderer sendiri
melalui adapter yang terdokumentasi.


============================================================
11. PHASE 7 — PROTECTED AND LOCKED CONTENT
============================================================

Tambahkan generic protected content support.

Contoh penggunaan:

- Company logo.
- Document watermark.
- Signature block.
- Legal disclaimer.
- Document identifier.
- Dynamic data field.
- Document header.
- Document footer.
- Generated content.
- Read-only section.

Contoh API konseptual:

{
  id: "signature-block",
  editable: false,
  removable: false,
  movable: false,
  selectable: true
}

Dukung configurable permissions:

- editable
- removable
- movable
- selectable
- copyable
- replaceable

Pastikan protection bekerja pada:

- Keyboard input.
- Backspace.
- Delete.
- Cut.
- Paste.
- Drag and drop.
- Select all.
- Replace selection.
- Undo/redo.
- Table manipulation.
- Source mode.
- External API commands.

Gunakan transaction-level validation jika dibutuhkan.

Jangan hanya menggunakan contenteditable="false"
sebagai satu-satunya mekanisme perlindungan.

Pastikan protected content tetap dipertahankan dalam
HTML export dan JSON export.

Dokumentasikan bahwa editor protection merupakan kontrol
editing di sisi client.

Security dan authorization untuk dokumen bisnis tetap
menjadi tanggung jawab aplikasi pengguna dan backendnya.


============================================================
12. PHASE 8 — EXTERNAL EDITOR CONTROL API
============================================================

Implementasikan imperative public API melalui React ref
dan standalone browser instance.

Contoh:

const editorRef = useRef<AksaraDocRef>(null)

<AksaraDoc
  ref={editorRef}
  initialContent={html}
/>

Sediakan API yang konsisten.

Content:

- getHTML()
- setHTML(html, options?)
- getJSON()
- setJSON(json, options?)
- getText()
- getDocument()
- setDocument(document, options?)
- clearContent()
- insertText(text)
- insertHTML(html)
- insertContent(content)
- insertPlaceholder(variable)
- insertBlock(block)

Selection:

- focus()
- blur()
- getSelection()
- setSelection(selection)
- getSelectedText()
- selectAll()
- saveSelection()
- restoreSelection()

History:

- undo()
- redo()
- canUndo()
- canRedo()
- clearHistory() jika aman dan didukung.

State:

- isDirty()
- markAsSaved()
- isFocused()
- isEditable()
- setEditable(value)
- isReady()
- getWordCount()
- getCharacterCount()
- getPageCount()

Document layout:

- getLayout()
- setLayout(layout)
- getMargins()
- setMargins(margins)
- getPageSize()
- setPageSize(pageSize)
- getOrientation()
- setOrientation(orientation)

Header and footer:

- getHeader()
- setHeader(content)
- getFooter()
- setFooter(content)
- getRunningParts()
- setRunningParts(parts)

Print and export:

- print()
- getPrintHTML()
- exportHTML()
- exportJSON()
- exportDOCX() jika tersedia.

Validation:

- validateDocument()
- getCompatibilityReport()
- getUnsupportedFeatures()

Advanced integration:

- getEditor() atau API akses Tiptap yang terdokumentasi.
- executeCommand()
- subscribe()
- unsubscribe()

Gunakan typed method signatures.

Jangan menggunakan any secara sembarangan.

Pastikan method dapat dipanggil dengan aman sebelum editor
ready atau setelah editor unmount.

Tentukan behavior yang jelas untuk kondisi tersebut.

Pastikan setHTML dan setJSON memiliki opsi untuk:

- emitUpdate.
- preserveSelection.
- addToHistory.
- resetHistory.
- validation mode.

Hindari infinite loop pada React controlled component.

Hindari kehilangan posisi kursor ketika menerima pembaruan
HTML yang secara semantik sama.

External sidebar harus bisa menyisipkan placeholder ke
posisi kursor terakhir, meskipun fokus berpindah ke tombol
atau panel di luar editor.


============================================================
13. PHASE 9 — CONFIGURABLE RIBBON AND TOOLBAR
============================================================

Tambahkan konfigurasi fitur yang memungkinkan aplikasi
pengguna mengontrol UI editor.

Contoh:

<AksaraDoc
  features={{
    fileMenu: false,
    newDocument: false,
    openDocument: false,
    save: true,
    print: false,
    importDocx: false,
    exportDocx: true,
    images: true,
    tables: true,
    shapes: false,
    attachments: false,
    video: false,
    spelling: false,
    review: false,
    mailMerge: false,
    headerFooter: true,
    pageLayout: true,
    sourceCode: true,
    placeholders: true,
    statusBar: true,
    ruler: true,
    zoom: true
  }}
/>

Pastikan seluruh fitur existing tetap aktif secara default
sesuai behavior versi sebelumnya.

Dukung:

- Hide ribbon tabs.
- Hide ribbon groups.
- Hide individual commands.
- Disable individual commands.
- Custom ribbon tabs.
- Custom ribbon groups.
- Custom buttons.
- Custom icons.
- Custom dropdown.
- Custom action handlers.
- Custom keyboard shortcuts.
- Custom context menu.
- Custom sidebar integration.

Contoh API:

<AksaraDoc
  ribbon={{
    customTabs: [
      {
        id: "custom-tools",
        label: "Custom Tools",
        groups: [
          {
            id: "insert-data",
            label: "Insert Data",
            commands: [
              {
                id: "insert-variable",
                label: "Variable",
                onClick: ({ editor }) => {
                  editor.insertText("{{name}}")
                }
              }
            ]
          }
        ]
      }
    ]
  }}
/>

Bedakan antara:

- Hidden feature.
- Disabled feature.
- Unsupported feature.
- Disallowed feature.

Fitur yang disembunyikan tidak boleh menyebabkan dokumen
yang sudah memiliki fitur tersebut kehilangan konten.

Jika fitur benar-benar dinonaktifkan, tentukan apakah
command, keyboard shortcut, dan paste operation juga harus
dinonaktifkan berdasarkan konfigurasi.


============================================================
14. PHASE 10 — HEADER, FOOTER AND DOCUMENT LAYOUT
============================================================

Tingkatkan interoperability header dan footer.

Pastikan header/footer dapat diakses, disimpan, dimuat,
dan diekspor secara independen.

Dukung:

- Header HTML.
- Footer HTML.
- Header JSON.
- Footer JSON.
- Different first page.
- Different odd/even pages jika didukung.
- Page numbering.
- Total page count.
- Dynamic fields.
- Images and logos.
- Tables.
- Protected content.
- Custom placeholders.
- Header distance.
- Footer distance.
- Header height.
- Footer height.

Dukung document layout configuration:

- A3.
- A4.
- A5.
- Letter.
- Legal.
- Custom page size.
- Portrait.
- Landscape.
- Margin top.
- Margin bottom.
- Margin left.
- Margin right.
- Gutter.
- Header/footer spacing.

Pastikan document state dapat diserialisasi sebagai satu
dokumen lengkap.

Contoh konsep:

interface AksaraDocument {
  schemaVersion: number;
  title: string;
  content: DocumentNode;
  layout: DocumentLayout;
  runningParts: DocumentRunningParts;
  metadata?: Record<string, unknown>;
}

Sesuaikan dengan existing format dan sediakan migration
adapter jika diperlukan.

Jangan memutus kompatibilitas document file sebelumnya.

Pastikan perubahan header, footer, atau layout dapat
menghasilkan event perubahan dokumen tanpa harus mengubah
isi body.

Sediakan callback seperti:

- onChange
- onDocumentChange
- onLayoutChange
- onHeaderChange
- onFooterChange
- onSelectionChange
- onDirtyChange
- onReady
- onError
- onSave
- onImportWarning

Pertahankan signature callback existing jika sudah digunakan.

Tambahkan callback baru secara backward-compatible.


============================================================
15. PHASE 11 — PAGINATION AND PRINT FIDELITY
============================================================

Audit pagination engine dan print rendering.

Tujuan:

Tampilan halaman di editor harus sedekat mungkin dengan
hasil print preview dan PDF pada rendering environment
yang sama.

Periksa:

- Page size calculation.
- CSS unit conversion.
- Font measurement.
- Font loading.
- Line height.
- Paragraph spacing.
- Table row measurement.
- Header/footer reserved space.
- Image dimensions.
- Page boundaries.
- Browser zoom.
- Editor zoom.
- Device pixel ratio.
- Print stylesheet.

Implementasikan atau tingkatkan:

- Manual page break.
- Automatic pagination.
- Keep with next.
- Keep lines together.
- Prevent table row splitting.
- Widow and orphan control.
- Repeat table headers.
- Section break preservation.
- Page break before.
- Page break after.
- Page break inside.
- Long paragraph handling.
- Oversized image handling.
- Oversized table row handling.

Pastikan tidak terjadi:

- Infinite pagination loop.
- Duplicate content.
- Missing content.
- Blank page yang tidak seharusnya.
- Footer overlap.
- Header overlap.
- Clipped content.
- Table overflow.
- Unnecessary page breaks.
- Perubahan layout akibat zoom.

Untuk elemen yang lebih tinggi dari satu halaman,
gunakan fallback yang aman agar pagination tetap selesai
dan konten tetap dapat diakses.

Tunggu document.fonts.ready dan image readiness sebelum
proses pengukuran final atau printing jika diperlukan.

Pisahkan:

- Document content.
- Editor decorations.
- Pagination metadata.
- Page separators.
- Selection indicators.
- Print layout.
- Export layout.

Pagination decorations tidak boleh tersimpan sebagai
konten pengguna dalam hasil HTML atau JSON.

Sediakan:

getPrintHTML()

yang menghasilkan self-contained HTML document dengan:

- Valid HTML structure.
- Required document styles.
- Page layout CSS.
- Print stylesheet.
- Header/footer.
- Document body.
- Safe embedded resources sesuai konfigurasi.

Fitur ini harus dapat digunakan oleh:

- Browser print.
- Headless Chromium.
- Puppeteer.
- Playwright.
- External PDF rendering service.

Jangan mewajibkan aplikasi pengguna menjalankan backend
tertentu.

Dokumentasikan keterbatasan perbedaan rendering lintas
browser, operating system, dan font availability.


============================================================
16. PHASE 12 — HTML SOURCE MODE
============================================================

Tambahkan optional HTML source editing mode.

Fitur:

- Toggle Visual / Source.
- View HTML source.
- Edit HTML source.
- Syntax validation.
- Import validation.
- Error highlighting jika memungkinkan.
- Compatibility warnings.
- Restore previous valid source.
- Apply changes.
- Cancel changes.
- Read-only source mode.
- Keyboard navigation.

Pastikan:

- Berpindah mode tanpa perubahan tidak merusak HTML.
- Source mode tidak menghapus custom attribute.
- Source mode tidak menghapus template marker.
- Source mode tidak memformat ulang placeholder.
- Invalid HTML tidak menyebabkan editor crash.
- Invalid source tidak langsung menimpa dokumen valid.
- Protected content rules tetap diterapkan.
- Security sanitization tetap berlaku.

Jika dokumen mengandung struktur yang belum didukung
visual editor, source mode harus dapat menjadi fallback.

Jangan menyisipkan unsupported raw HTML ke DOM aplikasi
tanpa sanitization.

Source mode dapat menggunakan textarea ringan jika cukup.

Jangan menambahkan dependency editor kode yang besar
tanpa kebutuhan nyata.


============================================================
17. PHASE 13 — IMPORT COMPATIBILITY REPORT
============================================================

Implementasikan document compatibility analyzer.

Sebelum atau selama proses import, periksa fitur yang
berpotensi hilang atau berubah.

Deteksi:

- Unsupported HTML tags.
- Unsupported HTML attributes.
- Unsupported CSS properties.
- Unsupported CSS values.
- Unsupported measurement units.
- Unsupported table structures.
- Unsupported custom nodes.
- Unrecognized placeholders.
- Invalid template sections.
- Missing fonts.
- Unsupported image formats.
- Unsupported layout features.
- Potential pagination changes.
- Content removed by security policy.

Contoh API:

interface CompatibilityIssue {
  code: string;
  severity: "info" | "warning" | "error";
  message: string;
  element?: string;
  attribute?: string;
  property?: string;
  location?: string;
  action?: "preserved" | "normalized" |
           "removed" | "rejected" | "fallback";
}

interface CompatibilityReport {
  supported: boolean;
  issues: CompatibilityIssue[];
  summary: {
    errors: number;
    warnings: number;
    preserved: number;
    normalized: number;
    removed: number;
  };
}

Sediakan import policies:

- permissive
- preserve
- strict

Definisikan behavior setiap policy.

Permissive:
Izinkan import dengan warning dan sanitization.

Preserve:
Pertahankan unsupported content secara aman sejauh mungkin.

Strict:
Tolak import jika terdapat risiko kehilangan data
atau fitur yang tidak dapat dipertahankan.

Seluruh policy tetap wajib mematuhi security requirements.

Sediakan callback:

onImportWarning(report)

Dan API:

analyzeHTML(html)
getCompatibilityReport()
validateDocument()

Jika memungkinkan, sediakan UI compatibility dialog
yang dapat diaktifkan atau dinonaktifkan.

Contoh:

Document Compatibility

- 3 unsupported CSS properties.
- 2 custom elements require extensions.
- 1 table layout may change.
- 4 protected placeholders detected.

Actions:

- View details.
- Open source mode.
- Continue import.
- Cancel.

Jangan menyertakan seluruh dokumen atau data sensitif
di dalam diagnostic log secara default.


============================================================
18. PHASE 14 — SECURITY AND SAFE SERIALIZATION
============================================================

Pastikan peningkatan HTML fidelity tidak membuka
kerentanan keamanan.

Gunakan defense-in-depth.

Periksa seluruh jalur input:

- initialContent.
- value.
- setHTML.
- insertHTML.
- Clipboard paste.
- Drag and drop.
- HTML file import.
- DOCX import.
- JSON import.
- Custom nodes.
- Header/footer.
- Source mode.
- External commands.

Validasi atau sanitize:

- HTML elements.
- HTML attributes.
- CSS declarations.
- URL schemes.
- External resources.
- Data URI.
- SVG.
- Embedded content.
- File attachment metadata.
- Custom node attributes.

Blokir executable content dan event handler berbahaya.

Gunakan configurable resource policy untuk:

- Remote images.
- Embedded images.
- Allowed protocols.
- Allowed origins.
- Maximum resource size.
- Maximum document size.
- Maximum nesting depth.
- Maximum table dimensions.

Pastikan:

- Unsupported HTML tidak dieksekusi.
- Preserved opaque content tidak menjadi executable.
- Remote asset loading dapat dikontrol aplikasi pengguna.
- Import validation tidak dapat dilewati melalui JSON.
- Export HTML tidak memasukkan event handler berbahaya.
- Custom attributes divalidasi sesuai schema.

Jangan membuat security protection bergantung pada
regex HTML sederhana saja.

Pertahankan kemampuan legitimate document formatting
selama aman.


============================================================
19. PHASE 15 — PERFORMANCE AND RELIABILITY
============================================================

Audit performa sebelum dan sesudah implementasi.

Target penggunaan:

- 1-page document.
- 10-page document.
- 50-page document.
- 100-page document.
- Large document with multiple tables.
- Document with hundreds of placeholders.
- Document with multiple images.
- Multiple editor instances.

Ukur:

- Initial mount time.
- HTML parsing time.
- HTML serialization time.
- Document loading time.
- Typing responsiveness.
- Pagination time.
- Memory usage.
- React render frequency.
- Print preparation time.
- Bundle size.

Optimalkan:

- Avoid unnecessary React renders.
- Avoid recreating editor instances.
- Avoid full document serialization on every selection change.
- Avoid full pagination on every keystroke jika tidak diperlukan.
- Incremental pagination jika memungkinkan.
- Batch DOM measurement.
- Cache font measurements secara aman.
- Lazy-load optional features.
- Clean up event listeners.
- Clean up observers.
- Clean up timers.
- Release unused object URLs.

Pastikan editor tetap stabil dalam React Strict Mode.

Pastikan beberapa instance editor dalam halaman yang sama
tidak saling memengaruhi.

Jangan menerapkan optimasi yang mengorbankan document
correctness atau menyebabkan kehilangan data.


============================================================
20. PHASE 16 — AUTOMATED REGRESSION TESTING
============================================================

Buat comprehensive test suite.

Gunakan testing framework dan tooling existing sejauh
memungkinkan.

Tambahkan test fixtures generik yang tidak menggunakan
data bisnis atau data pribadi nyata.

Kategori fixtures:

1. Simple formatted document.
2. Business letter.
3. Multi-page agreement.
4. Invoice.
5. Purchase order.
6. Application form.
7. Meeting minutes.
8. Financial report.
9. Approval document.
10. Employment contract.
11. Certificate.
12. Document with signature blocks.
13. Document with complex tables.
14. Document with merged cells.
15. Document with percentage column widths.
16. Document with nested lists.
17. Document with conditional placeholders.
18. Document with repeating table rows.
19. Document with custom attributes.
20. Document with protected blocks.
21. Document with header and footer.
22. Document with multiple page breaks.
23. Document with embedded images.
24. Document with mixed measurement units.
25. Document with custom extensions.

Gunakan minimal 25 representative document fixtures.

Tambahkan jenis pengujian berikut.

A. HTML round-trip tests

HTML input
→ editor
→ HTML output

Bandingkan normalized semantic representation.

B. Repeated round-trip tests

Import dan export dokumen yang sama sebanyak 10 kali.

Pastikan tidak terjadi:

- Progressive style loss.
- Progressive spacing changes.
- Accumulating wrapper elements.
- Duplicate attributes.
- Increasing paragraph count.
- Increasing page count.
- Placeholder corruption.

C. JSON round-trip tests

HTML
→ JSON
→ HTML

JSON
→ Editor
→ JSON

D. Table fidelity tests

Periksa:

- Row count.
- Column count.
- Colspan.
- Rowspan.
- Percentage width.
- Absolute width.
- Border.
- Padding.
- Alignment.
- Header row.
- Colgroup.
- Cell content.

E. Placeholder preservation tests

Periksa:

- Placeholder count.
- Placeholder name.
- Placeholder order.
- Placeholder position.
- Opening markers.
- Closing markers.
- Nested sections.
- Conditional sections.
- Repeating table rows.
- Placeholders inside formatted text.

F. Editing isolation tests

Gunakan dokumen kompleks.

Ubah satu kata pada satu paragraf.

Pastikan bagian lain tidak berubah:

- Formatting.
- Table.
- Header.
- Footer.
- Placeholder.
- Page break.
- Custom attributes.
- Protected content.

G. Visual regression tests

Gunakan browser automation yang tersedia.

Render baseline HTML dan hasil export editor
dengan browser, font, viewport, ukuran halaman,
dan print settings yang sama.

Bandingkan:

- Screenshot.
- Page count.
- Element position.
- Table dimensions.
- Text wrapping.
- Page boundaries.
- Header/footer placement.
- Content overflow.

Gunakan toleransi yang terdokumentasi untuk perbedaan
anti-aliasing dan font rendering.

Jangan menaikkan tolerance hanya agar test lulus.

H. PDF regression tests

Generate PDF dari:

1. Original HTML.
2. Round-tripped HTML.
3. Native print pipeline AksaraDoc.

Bandingkan:

- Page count.
- Extracted text.
- Table structure sejauh dapat diperiksa.
- Placeholder presence.
- Missing content.
- Unexpected blank pages.
- Visual page differences.

I. External API tests

Periksa seluruh imperative API.

J. React integration tests

Periksa:

- Controlled mode.
- Uncontrolled mode.
- React Strict Mode.
- Component remount.
- Multiple editor instances.
- External content updates.
- External toolbar.
- External sidebar insertion.
- Read-only mode.

K. Package consumer tests

Pastikan penggunaan package berhasil pada:

- React application.
- Vite.
- Next.js App Router dengan client component.
- TypeScript consumer.
- ESM consumer.
- CommonJS consumer jika didukung.
- Standalone browser usage.

L. Security tests

Pastikan seluruh import path mematuhi sanitization
dan resource policy.


============================================================
21. PHASE 17 — DEVELOPER EXPERIENCE
============================================================

Perbarui public TypeScript definitions.

Pastikan konsistensi antara:

- Runtime exports.
- Public props.
- Public interfaces.
- Ref API.
- Standalone API.
- Type declarations.
- Package exports.
- README examples.

Jika memungkinkan, generate declaration files dari
TypeScript source untuk mengurangi perbedaan antara
implementasi dan types manual.

Sediakan dokumentasi:

docs/
  architecture.md
  html-fidelity.md
  supported-html.md
  supported-css.md
  table-formatting.md
  editor-api.md
  extensions.md
  custom-nodes.md
  placeholders.md
  protected-content.md
  toolbar-customization.md
  header-footer.md
  pagination.md
  printing.md
  source-mode.md
  compatibility-report.md
  security.md
  migration-guide.md
  testing.md

Sesuaikan dengan struktur dokumentasi existing.

Buat contoh integrasi yang dapat dijalankan:

- Basic editor.
- Controlled React editor.
- External toolbar.
- External placeholder sidebar.
- Custom extension.
- Custom node.
- Protected logo.
- Editable template.
- Custom ribbon.
- HTML source mode.
- External print integration.
- Header/footer persistence.
- Read-only document viewer.

Tambahkan compatibility matrix yang menjelaskan:

- Fully supported.
- Partially supported.
- Preserved only.
- Unsupported.
- Rejected for security.

Jangan mengklaim fitur fully supported jika hanya
berhasil ditampilkan tetapi hilang saat export.


============================================================
22. EXPECTED PUBLIC API
============================================================

Berikut contoh penggunaan ideal.

Gunakan sebagai referensi desain API,
bukan kewajiban untuk menggunakan nama yang persis sama.

import { useRef } from "react";

import {
  AksaraDoc,
  type AksaraDocRef
} from "@desainkode/aksaradoc";

import "@desainkode/aksaradoc/style.css";

export function DocumentEditor() {
  const editorRef = useRef<AksaraDocRef>(null);

  return (
    <div>
      <button
        onClick={() => {
          editorRef.current?.insertPlaceholder("customer.name");
        }}
      >
        Insert Name
      </button>

      <button
        onClick={() => {
          const document = editorRef.current?.getDocument();

          console.log(document);
        }}
      >
        Get Document
      </button>

      <AksaraDoc
        ref={editorRef}
        initialTitle="Example Document"
        initialContent="<p>Hello {{customer.name}}</p>"
        height="100vh"

        features={{
          fileMenu: false,
          print: true,
          tables: true,
          images: true,
          sourceCode: true,
          placeholders: true,
          headerFooter: true
        }}

        template={{
          enabled: true,
          delimiters: ["{{", "}}"],
          protectVariables: true
        }}

        compatibility={{
          mode: "preserve",
          showWarnings: true
        }}

        onReady={() => {
          console.log("Editor ready");
        }}

        onChange={({ html, json }) => {
          console.log(html, json);
        }}

        onDocumentChange={(document) => {
          console.log(document);
        }}

        onImportWarning={(report) => {
          console.warn(report);
        }}

        onSave={(document) => {
          console.log(document);
        }}
      />
    </div>
  );
}

Pastikan contoh API final benar-benar sesuai dengan
runtime dan TypeScript declarations yang dihasilkan.


============================================================
23. ACCEPTANCE CRITERIA
============================================================

Pengembangan dinyatakan selesai apabila:

[ ] Existing tests tetap lulus.
[ ] TypeScript typecheck lulus.
[ ] Production build berhasil.
[ ] Library build berhasil.
[ ] Standalone build berhasil.
[ ] Package consumer test berhasil.
[ ] Existing saved documents dapat dibuka.
[ ] Existing public API tetap dapat digunakan.
[ ] Tidak ada silent content loss untuk supported HTML.
[ ] Tidak ada silent placeholder loss.
[ ] Tidak ada silent custom node loss.
[ ] Supported percentage widths dipertahankan.
[ ] Supported absolute units dipertahankan.
[ ] Supported borders dipertahankan.
[ ] Cell padding dipertahankan.
[ ] Table structure dipertahankan.
[ ] Colspan dan rowspan dipertahankan.
[ ] Header/footer dapat disimpan dan dimuat kembali.
[ ] Layout dapat disimpan dan dimuat kembali.
[ ] Custom extensions dapat diregistrasikan.
[ ] External ref API dapat digunakan.
[ ] Ribbon dapat dikonfigurasi.
[ ] Protected content dapat dikonfigurasi.
[ ] Source mode berfungsi.
[ ] Compatibility report berfungsi.
[ ] Unsupported content menghasilkan warning atau rejection.
[ ] Tidak ada executable HTML dari input tidak dipercaya.
[ ] Tidak ada pagination infinite loop.
[ ] Tidak ada unexpected blank pages pada fixtures.
[ ] Tidak ada missing content pada PDF fixtures.
[ ] Minimal 25 representative fixtures tersedia.
[ ] Visual regression tests tersedia.
[ ] PDF regression tests tersedia.
[ ] Performance benchmark tersedia.
[ ] Documentation diperbarui.
[ ] Known limitations didokumentasikan.

Untuk seluruh supported fixture dengan rendering environment
yang sama, targetkan:

- 100% content preservation.
- 100% placeholder preservation.
- 100% supported attribute preservation.
- 100% supported table structure preservation.
- 100% supported formatting preservation secara semantik.
- Page count yang konsisten ketika layout input dan output
  seharusnya identik.
- Tidak ada perubahan visual material tanpa penjelasan.

Jika target belum tercapai, jangan menyembunyikan hasilnya.

Laporkan secara spesifik fixture yang gagal,
penyebabnya, dan keterbatasan yang tersisa.


============================================================
24. IMPLEMENTATION STRATEGY
============================================================

Kerjakan secara bertahap dengan urutan prioritas berikut.

P0 — Critical document correctness

1. Architecture audit.
2. Baseline regression fixtures.
3. HTML round-trip fidelity.
4. CSS style preservation.
5. Table fidelity.
6. Custom attribute preservation.
7. Template marker preservation.
8. Security validation.

P1 — Integration architecture

9. Extension API.
10. External ref API.
11. Protected content.
12. Document state persistence.
13. Header/footer interoperability.
14. Compatibility report.

P2 — Document rendering

15. Pagination consistency.
16. Print fidelity.
17. HTML source mode.
18. Visual regression tests.
19. PDF regression tests.

P3 — Developer experience

20. Configurable ribbon.
21. Custom commands.
22. Performance optimization.
23. Package compatibility.
24. Documentation.
25. Examples.

Pada setiap phase:

1. Identifikasi root cause.
2. Buat regression test yang mereproduksi kekurangan.
3. Implementasikan solusi.
4. Jalankan targeted tests.
5. Periksa dampak terhadap fitur existing.
6. Jalankan relevant regression tests.
7. Perbarui dokumentasi terkait.
8. Lanjutkan phase berikutnya.

Jangan melakukan unrelated refactoring.

Jangan menunda perbaikan correctness demi cosmetic changes.

Jika terdapat masalah arsitektur yang membutuhkan perubahan
besar, jelaskan alasan dan pertahankan migration path.

Jangan berhenti setelah menyelesaikan satu phase apabila
phase berikutnya masih dapat dikerjakan.

Gunakan kemampuan yang tersedia secara maksimal untuk
menyelesaikan seluruh scope.


============================================================
25. FINAL VERIFICATION
============================================================

Setelah implementasi selesai:

- Jalankan seluruh existing tests.
- Jalankan seluruh regression tests baru.
- Jalankan TypeScript validation.
- Jalankan library build.
- Jalankan standalone build.
- Jalankan package installation consumer test.
- Jalankan browser integration test.
- Jalankan performance benchmark.
- Jalankan visual comparison.
- Jalankan PDF comparison.
- Periksa generated public type declarations.
- Periksa package contents.
- Periksa git diff dan pastikan tidak ada perubahan
  yang tidak berkaitan.

Buat laporan:

docs/document-fidelity-results.md

Isi laporan:

1. Executive summary.
2. Confirmed issues before implementation.
3. Root causes.
4. Implemented solutions.
5. Changed files.
6. New public APIs.
7. Backward compatibility status.
8. Before and after metrics.
9. HTML fidelity results.
10. Table fidelity results.
11. Placeholder preservation results.
12. Pagination results.
13. PDF comparison results.
14. Security validation results.
15. Performance results.
16. Bundle size comparison.
17. Test results.
18. Remaining limitations.
19. Migration notes.
20. Recommended next improvements.

Gunakan tabel perbandingan before/after dengan hasil
pengujian aktual.

Jangan mengarang angka benchmark.
Jangan mengklaim test lulus jika belum dijalankan.
Jangan mengklaim visual fidelity jika belum dibandingkan.
Jangan menghapus test yang gagal agar build terlihat sukses.


============================================================
26. FINAL INSTRUCTIONS
============================================================

Mulai dari investigasi arsitektur project aktual.

Pertahankan semua kemampuan AksaraDoc yang saat ini
sudah bekerja dengan baik.

Implementasikan seluruh peningkatan sebagai fitur library
generik yang dapat digunakan berbagai developer.

Prioritaskan:

1. Document correctness.
2. Data preservation.
3. Security.
4. Backward compatibility.
5. Visual fidelity.
6. Extensibility.
7. Performance.
8. Developer experience.

Pastikan AksaraDoc dapat digunakan sebagai:

- Standalone word processor.
- Embedded rich text editor.
- Business document editor.
- Dynamic template editor.
- Document generation frontend.
- HTML document editor.
- External PDF rendering frontend.
- Custom application document engine.

Jangan menambahkan logic spesifik perusahaan atau aplikasi.

Jangan melakukan npm publish, git push, atau version bump.

Kerjakan implementasi sampai selesai dan verifikasi hasilnya.