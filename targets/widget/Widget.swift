import SwiftUI
import WidgetKit

// MARK: - Shared data (written by the app, src/engine/widget.ts → WidgetSnapshot)

let appGroup = "group.com.iracloud.orientir"
let snapshotKey = "snapshot"

struct StickyNote: Codable, Identifiable {
  let id: String
  let title: String
  let note: String
  let emoji: String
  let paper: String
  let accent: String
  let deadline: String?
  let next: String?
  let done: Int
  let total: Int
}

struct DayItem: Codable, Hashable {
  let title: String
  let time: String?
  let emoji: String
  let done: Bool
}

struct DayList: Codable {
  let date: String
  let items: [DayItem]
}

struct Snapshot: Codable {
  let updatedAt: String
  let stickies: [StickyNote]
  let days: [DayList]

  static let empty = Snapshot(updatedAt: "", stickies: [], days: [])

  static func load() -> Snapshot {
    guard
      let raw = UserDefaults(suiteName: appGroup)?.string(forKey: snapshotKey),
      let data = raw.data(using: .utf8),
      let snap = try? JSONDecoder().decode(Snapshot.self, from: data)
    else { return .empty }
    return snap
  }

  static let preview = Snapshot(
    updatedAt: "",
    stickies: [
      StickyNote(id: "1", title: "Запустить Инстаграм", note: "Каждый день по маленькому шагу", emoji: "📸", paper: "#FFF3A3", accent: "#E1306C", deadline: nil, next: "Снять 3 рилса", done: 2, total: 5),
      StickyNote(id: "2", title: "Проект дома", note: "", emoji: "🏡", paper: "#FFD6E0", accent: "#8D6E63", deadline: nil, next: "Встреча с архитектором", done: 1, total: 4),
    ],
    days: [DayList(date: Snapshot.iso(Date()), items: [
      DayItem(title: "Снять 3 рилса", time: "10:00", emoji: "📸", done: false),
      DayItem(title: "Вода", time: "12:00", emoji: "💚", done: false),
      DayItem(title: "Уход за кожей", time: "21:30", emoji: "✨", done: true),
    ])]
  )

  static func iso(_ d: Date) -> String {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: d)
  }

  /// Items for that local day: open first, then done.
  func items(on date: Date) -> [DayItem] {
    let key = Snapshot.iso(date)
    let list = days.first(where: { $0.date == key })?.items ?? []
    return list.filter { !$0.done } + list.filter { $0.done }
  }
}

func daysLeft(_ deadline: String?, from date: Date) -> String? {
  guard let deadline else { return nil }
  let f = DateFormatter()
  f.locale = Locale(identifier: "en_US_POSIX")
  f.timeZone = .current
  f.dateFormat = "yyyy-MM-dd"
  guard let end = f.date(from: deadline) else { return nil }
  let cal = Calendar.current
  let n = cal.dateComponents([.day], from: cal.startOfDay(for: date), to: cal.startOfDay(for: end)).day ?? 0
  if n == 0 { return "срок сегодня" }
  return n > 0 ? "ещё \(n) дн." : "просрочено \(-n) дн."
}

extension Color {
  init(hex: String) {
    let s = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
    var v: UInt64 = 0
    Scanner(string: s).scanHexInt64(&v)
    self.init(
      red: Double((v >> 16) & 0xFF) / 255,
      green: Double((v >> 8) & 0xFF) / 255,
      blue: Double(v & 0xFF) / 255
    )
  }
}

let ink = Color(hex: "#2B2620")
let muted = Color(hex: "#6B6257")

// MARK: - Timeline: one entry now and one per midnight, so "today" turns over without opening the app

struct Entry: TimelineEntry {
  let date: Date
  let snap: Snapshot
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: Date(), snap: .preview) }

  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    let snap = Snapshot.load()
    completion(Entry(date: Date(), snap: context.isPreview && snap.stickies.isEmpty && snap.days.isEmpty ? .preview : snap))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    let snap = Snapshot.load()
    let cal = Calendar.current
    var entries = [Entry(date: Date(), snap: snap)]
    var day = cal.startOfDay(for: Date())
    for _ in 0..<6 {
      day = cal.date(byAdding: .day, value: 1, to: day)!
      entries.append(Entry(date: day, snap: snap))
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

// MARK: - Sticky notes widget

struct StickyView: View {
  let s: StickyNote
  let date: Date
  let compact: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      RoundedRectangle(cornerRadius: 2).fill(Color(hex: s.accent)).frame(width: 28, height: 4)
      Text("\(s.emoji) \(s.title)")
        .font(.system(size: compact ? 14 : 16, weight: .heavy))
        .foregroundColor(ink)
        .lineLimit(compact ? 3 : 2)
      if !s.note.isEmpty && !compact {
        Text(s.note).font(.system(size: 12).italic()).foregroundColor(muted).lineLimit(2)
      }
      if let next = s.next {
        Text("→ \(next)").font(.system(size: 12, weight: .medium)).foregroundColor(ink).lineLimit(2)
      }
      Spacer(minLength: 0)
      HStack {
        if s.total > 0 { Text("\(s.done)/\(s.total)") }
        Spacer(minLength: 0)
        if let left = daysLeft(s.deadline, from: date) { Text(left) }
      }
      .font(.system(size: 10))
      .foregroundColor(muted)
    }
    .padding(10)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(RoundedRectangle(cornerRadius: 8).fill(Color(hex: s.paper)))
  }
}

struct StickiesView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let notes = entry.snap.stickies
    Group {
      if notes.isEmpty {
        VStack(spacing: 6) {
          Text("📌").font(.title2)
          Text("Закрепи цель в приложении").font(.caption).multilineTextAlignment(.center).foregroundColor(muted)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      } else {
        switch family {
        case .systemSmall:
          StickyView(s: notes[0], date: entry.date, compact: true)
        case .systemMedium:
          HStack(spacing: 8) {
            ForEach(notes.prefix(2)) { StickyView(s: $0, date: entry.date, compact: true) }
          }
        default:
          let rows = Array(notes.prefix(4))
          VStack(spacing: 8) {
            HStack(spacing: 8) { ForEach(rows.prefix(2)) { StickyView(s: $0, date: entry.date, compact: false) } }
            if rows.count > 2 {
              HStack(spacing: 8) { ForEach(rows.dropFirst(2)) { StickyView(s: $0, date: entry.date, compact: false) } }
            }
          }
        }
      }
    }
    .containerBackground(for: .widget) { Color("$widgetBackground") }
  }
}

struct StickiesWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "stickies", provider: Provider()) { entry in
      StickiesView(entry: entry)
    }
    .configurationDisplayName("Стикеры целей")
    .description("Закреплённые цели и следующий шаг к ним.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

// MARK: - Today widget (home screen + lock screen)

struct TodayView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry

  var body: some View {
    let items = entry.snap.items(on: entry.date)
    let open = items.filter { !$0.done }
    Group {
      switch family {
      case .accessoryInline:
        Text(open.first.map { "\($0.emoji) \($0.title)" } ?? "Дела сделаны ✓")
      case .accessoryRectangular:
        VStack(alignment: .leading, spacing: 1) {
          if open.isEmpty {
            Text("Всё сделано ✓").font(.headline)
          } else {
            ForEach(open.prefix(3), id: \.self) { item in
              Text("\(item.time.map { "\($0) " } ?? "")\(item.title)").font(.caption).lineLimit(1)
            }
          }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
      default:
        let limit = family == .systemLarge ? 11 : family == .systemMedium ? 4 : 4
        VStack(alignment: .leading, spacing: family == .systemSmall ? 3 : 5) {
          HStack {
            Text("Сегодня").font(.system(size: 15, weight: .heavy)).foregroundColor(ink)
            Spacer()
            if !items.isEmpty { Text("\(items.count - open.count)/\(items.count)").font(.caption2).foregroundColor(muted) }
          }
          if items.isEmpty {
            Text("Дел нет 🌿").font(.caption).foregroundColor(muted)
          }
          ForEach(items.prefix(limit), id: \.self) { item in
            HStack(spacing: 6) {
              Image(systemName: item.done ? "checkmark.circle.fill" : "circle")
                .font(.system(size: 12))
                .foregroundColor(item.done ? Color(hex: "#D9776B") : muted)
              Text("\(item.emoji) \(item.title)")
                .font(.system(size: family == .systemSmall ? 11 : 13))
                .strikethrough(item.done)
                .foregroundColor(item.done ? muted : ink)
                .lineLimit(1)
              Spacer(minLength: 0)
              if let t = item.time, family != .systemSmall {
                Text(t).font(.system(size: 11)).foregroundColor(muted)
              }
            }
          }
          if items.count > limit {
            Text("и ещё \(items.count - limit)").font(.caption2).foregroundColor(muted)
          }
          Spacer(minLength: 0)
        }
      }
    }
    .containerBackground(for: .widget) { Color("$widgetBackground") }
  }
}

struct TodayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "today", provider: Provider()) { entry in
      TodayView(entry: entry)
    }
    .configurationDisplayName("Сегодня")
    .description("Дела на сегодня по всем сферам.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
  }
}

@main
struct OrientirWidgets: WidgetBundle {
  var body: some Widget {
    StickiesWidget()
    TodayWidget()
  }
}
