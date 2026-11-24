import Foundation
import AppKit
import Vision
// Usage: swift scripts/content/ocr-vocabulary.swift input-png-directory output-directory page ...
let args = CommandLine.arguments
if args.count < 4 { fatalError("Provide input directory, output directory and physical page numbers.") }
let output = URL(fileURLWithPath: args[2], isDirectory: true)
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
for value in args.dropFirst(3) {
  guard let page = Int(value), let image = NSImage(contentsOfFile: "\(args[1])/page-\(page).png"), let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else {fatalError("Missing page image: \(value)")}
  let width = Double(cg.width), height = Double(cg.height)
  var lines: [[String: Any]] = []
  for column in 0...1 {
    let top = page == 105 ? 0.78 : 0.09
    let bottom = page == 105 ? 0.92 : 0.91
    let x = column == 0 ? 0.13 : 0.51
    let rectangle = CGRect(x: width * x, y: height * top, width: width * 0.37, height: height * (bottom - top))
    guard let cropped = cg.cropping(to: rectangle) else {fatalError("Invalid crop")}
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["en-US"]
    request.usesLanguageCorrection = false
    request.automaticallyDetectsLanguage = false
    try VNImageRequestHandler(cgImage: cropped).perform([request])
    for observation in request.results ?? [] {
      guard let candidate = observation.topCandidates(1).first else {continue}
      lines.append(["text": candidate.string, "confidence": candidate.confidence, "column": column, "y": observation.boundingBox.origin.y])
    }
  }
  let data = try JSONSerialization.data(withJSONObject: lines, options: [.prettyPrinted, .sortedKeys])
  try data.write(to: output.appendingPathComponent("page-\(page).json"))
  print("page \(page): \(lines.count) lines")
}
