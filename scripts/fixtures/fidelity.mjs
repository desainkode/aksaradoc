const grid =
  '<table style="width:100%;border-collapse:collapse;table-layout:fixed"><colgroup><col style="width:30%"><col style="width:5%"><col style="width:65%"></colgroup><tbody><tr><td style="border:1px solid #000;padding:4px">Name</td><td style="text-align:center">:</td><td>{{name}}</td></tr></tbody></table>';
const br = '<div data-break="Page" kind="Page"></div>';
export const fixtures = {
  format:
    '<p style="font-size:11pt;line-height:1.15;margin-bottom:4px;text-align:justify">Alpha&nbsp;beta<br>Gamma</p><p></p>',
  letter: "<h2>Notice</h2><p>Dear <strong>{{name}}</strong>,</p><p>Regards</p>",
  agreement: "<p>Clause 1</p>" + br + "<p>Clause 2</p>",
  invoice:
    '<table><caption>Totals</caption><thead><tr><th scope="col">Price</th></tr></thead><tbody><tr><td>12</td></tr></tbody><tfoot><tr><td>Total 12</td></tr></tfoot></table>',
  order: '<ol start="3" reversed type="I"><li>Pen</li><li>Ink</li></ol>',
  form: '<p><span data-variable="name"></span></p><p>Name: [[user]]</p>',
  minutes: "<h1>Minutes</h1><hr><p><em>Meeting</em></p>",
  finance: '<p style="text-align:right;color:green">100</p>' + grid,
  approval: "<p>{{#approved}}Yes{{/approved}}</p>",
  contract:
    '<p lang="id" dir="ltr">Pasal 1</p><p style="break-before:page">Pasal 2</p>',
  certificate:
    '<h1 style="letter-spacing:2pt">Certificate</h1><p>${recipient}</p>',
  signature: '<div data-block="signature"><p>Sign here</p></div>',
  complex:
    "<table><tr><td><p>A</p><p>B</p><ul><li>C</li></ul><table><tr><td>Nested</td></tr></table></td></tr></table>",
  merged:
    '<table><tr><th colspan="2">Head</th></tr><tr><td rowspan="2">A</td><td>B</td></tr><tr><td>C</td></tr></table>',
  grid,
  nested: '<ol start="4"><li>One<ul><li>Two</li></ul></li></ol>',
  conditional: "<p>{{#items}}{{^empty}}Item {{name}}{{/empty}}{{/items}}</p>",
  repeat:
    "<table><tbody>{{#rows}}<tr><td>{{item}}</td></tr>{{/rows}}</tbody></table>",
  attributes:
    '<p data-section="s" aria-label="title" id="alpha" title="A">Text</p>',
  locked: '<div data-block="lock"><p>Fixed</p></div><p>Edit</p>',
  bands: "<p>Page with bands</p>",
  breaks: "<p>One</p>" + br + "<p>Two</p>" + br + "<p>Three</p>",
  image:
    '<img alt="pixel" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=">',
  units:
    '<p style="margin:1mm 2em 3pt 4px;padding:0.1in;font-size:1rem;word-spacing:0.2em">Units</p>',
  extension:
    '<div data-reference="slot"></div><p><span data-variable="customer.name"></span></p>',
};
