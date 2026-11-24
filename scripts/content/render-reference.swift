import Foundation
import AppKit
import PDFKit
// Usage: swift scripts/content/render-reference.swift input.pdf output-directory physical-page ...
let args = CommandLine.arguments
guard args.count >= 4, let document = PDFDocument(url: URL(fileURLWithPath: args[1])) else {fatalError("Provide PDF, output directory and physical page numbers.")}
let folder = URL(fileURLWithPath: args[2], isDirectory: true)
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
for value in args.dropFirst(3) {
  guard let number = Int(value), number > 0, let page = document.page(at: number - 1) else {fatalError("Invalid page: \(value)")}
  let bounds = page.bounds(for: .mediaBox)
  let scale: CGFloat = 2
  let image = NSImage(size: NSSize(width: bounds.width * scale, height: bounds.height * scale))
  image.lockFocus()
  NSColor.white.setFill()
  NSRect(origin: .zero, size: image.size).fill()
  let context = NSGraphicsContext.current!.cgContext
  context.scaleBy(x: scale, y: scale)
  page.draw(with: .mediaBox, to: context)
  image.unlockFocus()
  guard let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil), let png = NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:]) else {fatalError("Render failed")}
  try png.write(to: folder.appendingPathComponent("page-\(number).png"))
  print("Rendered page \(number)")
}
