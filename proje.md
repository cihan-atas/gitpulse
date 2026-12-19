Harika bir vizyon. Yani salt bir "kim kaç commit attı" sayacından ziyade, **`scc` (Sloc, Cloc and Code)** gibi projenin dosya yapısını, satır türlerini (kod, yorum, boş satır) analiz edebilen; aynı zamanda bunu **Git katkı analiziyle (kim ne kadar yazdı, hangi dilde ne kadar aktif)** harmanlayan hibrit, profesyonel bir kod tabanı analiz aracına dönüştürüyoruz.

İşte projenin yeni mimarisini ve vizyonunu anlatan güncellenmiş **`README.md`** ve **`SPEC.md`** dokümanları.

---

### 1. `README.md`

```markdown
# ⚡ GitPulse (Code & Contributor Intelligence CLI)

`scc` hızında kod tabanı analizi ile Git katkı geçmişini birleştiren gelişmiş CLI analiz aracı. 

Hangi dilde kaç satır kod, yorum ve boşluk var? Bu dillerin ve dosyaların ne kadarı kime ait? Hangi dosyaların yok sayılacağını veya dahil edileceğini **tam kontrol bayraklarıyla (flags)** kullanıcı yönetir.

---

## 🚀 Öne Çıkan Özellikler

- 📐 **scc Benzeri Kod Analizi:** Dil bazında dosya sayısı, boş satır, yorum satırı ve saf kod (SLOC) dökümü.
- 👥 **Yazar Bazlı Sahiplik:** Hangi dilde ve hangi modülde kimin ne kadar aktif/yaşayan kodu (`git blame`) var?
- 🎛️ **Tam Dosya & Desen Kontrolü:** İster include/exclude desenleri verin, ister regex kullanın, isterseniz `.gitignore` kurallarına uyun.
- ⚡ **Gürültü & Lock Algılama:** Otomatik üretilmiş kodları (lockfile, minified, migration) otomatik işaretleme veya tek bayrakla eleme.
- 📊 **Zengin Çıktı Formatları:** Terminal tablosu, JSON veya Markdown raporu çıktısı.

---

## 🛠️ CLI Kullanımı ve Bayraklar (Flags)

### 1. Genel Analiz (Varsayılan ayarlar ve akıllı ignore ile)
```bash
gitpulse

```

### 2. scc Tarzı Dil Bazlı Kod Dağılımı

```bash
gitpulse code

```

### 3. Katkı ve Yazar Dağılımı (Kimin ne kadar payı var?)

```bash
gitpulse authors

```

### 4. Gelişmiş Filtreleme Bayrakları (Kullanıcı Kontrolü)

| Bayrak | Kısa | Açıklama | Örnek |
| --- | --- | --- | --- |
| `--include` | `-i` | Sadece belirli desen/uzantıları tara | `-i "*.ts,*.tsx"` |
| `--exclude` | `-e` | Belirli dosya/klasörleri hariç tut | `-e "dist/**,*.lock"` |
| `--ext` |  | Sadece belirli uzantılara odaklan | `--ext ts,tsx,go` |
| `--no-ignore` |  | `.gitignore` kurallarını yoksay, her şeyi tara | `--no-ignore` |
| `--exclude-generated` |  | Lock, bundle ve autogen dosyaları atla | `--exclude-generated` |
| `--since` |  | Katkı analizinde başlangıç tarihi ver | `--since "2024-01-01"` |
| `--by-file` |  | Dosya bazında satır satır döküm yap | `--by-file` |
| `--format` | `-f` | Çıktı formatı (`table`, `json`, `md`) | `-f json` |
| `--alias` |  | Yazar isimlerini birleştir | `--alias "idris=İdris AYDIN"` |

---

## 📋 Örnek Çıktılar

### A. Kod Tabanı Özeti (`gitpulse code`)

```text
───────────────────────────────────────────────────────────────────────────────
Language        Files       Lines       Blank     Comment        Code     Complexity
───────────────────────────────────────────────────────────────────────────────
TypeScript         84       14,230      1,120       1,450      11,660            312
TSX (React)        62       12,850        980         620      11,250            420
SQL (Migrations)   12        3,200        210         180       2,810             45
JSON                8        1,100          0           0       1,100              0
───────────────────────────────────────────────────────────────────────────────
Total             166       31,380      2,310       2,250      26,820            777
───────────────────────────────────────────────────────────────────────────────

```

### B. Kod Sahipliği & Katkı Özeti (`gitpulse authors -i "*.ts,*.tsx"`)

```text
───────────────────────────────────────────────────────────────────────────────
Author         Commits     Added    Removed    Active Lines (Blame)    Share
───────────────────────────────────────────────────────────────────────────────
cihan               18    22,141      5,602         17,234 (56.5%)   ████████░░░
İdris AYDIN         63    22,400      8,468         13,237 (43.5%)   ██████░░░░░
───────────────────────────────────────────────────────────────────────────────
Total               81    44,541     14,070         30,471 (100%)
───────────────────────────────────────────────────────────────────────────────

```

---

## ⚙️ Yapılandırma Dosyası (`.gitpulserc.json`)

Tüm CLI bayrakları proje kök dizininde bir dosyada kalıcı hale getirilebilir:

```json
{
  "include": ["src/**", "supabase/**"],
  "exclude": ["node_modules/**", "dist/**", "android/**", "ios/**"],
  "excludeGenerated": true,
  "aliases": {
    "İdris AYDIN": "İdris",
    "cihan-atas": "cihan"
  },
  "defaultFormat": "table"
}

```

```

---

### 2. `SPEC.md` (Teknik Mimari & Algoritma Tasarımı)

```markdown
# 🏗️ GitPulse Teknik Mimarisi (Specification)

## 1. Sistem Tasarımı ve Boru Hattı (Pipeline)

GitPulse, veriyi 4 sıralı fazda işler:

```text
[1. Keşif & Filtreleme] ──> [2. Kod Ayrıştırma (SLOC)] ──> [3. Git/Blame Analizi] ──> [4. Birleştirme & Rapor]
   (Glob / Ignore Engine)      (Lexer / Comment Scanner)       (History & Blame)         (Renderer)

```

---

## 2. Temel Modüller

### Modül A: File Discovery & Filter Engine

* **Girdi:** Çalışma dizini, CLI argümanları (`--include`, `--exclude`, `--ext`), `.gitignore` ve `.gitpulserc`.
* **Sorumluluk:**
* Git takibindeki (`git ls-files`) ve takipsiz yerel dosyaları listeler.
* Glob desenlerini derler (örn. `minimatch` veya `fast-glob`).
* Dosyaların ikili (binary) olup olmadığını veya lock dosyası (örn. `package-lock.json`, `yarn.lock`, `Cargo.lock`) olup olmadığını tespit eder.



### Modül B: Code Counter (SLOC & Dil Ayrıştırıcı)

* `scc` gibi her dili tanır (dosya uzantısı ve shebang bazlı).
* Dosyayı satır satır tarar:
* **Boş Satırlar:** Yalnızca boşluk ve sekme karakteri içeren satırlar.
* **Tek Satır Yorumlar:** Dile göre `//`, `#`, `--`, `/* ... */` gibi desenler.
* **Çok Satırlı Yorumlar (Block Comments):** Durum makinesi (State Machine) kullanarak yorum bloğu içindeki satırları koddan ayırır.
* **Kod:** Gerçek çalıştırılabilir kod satırları.



### Modül C: Git Blame & Contribution Engine

* **Stream Blame:** Büyük projelerde bellek şişmesini engellemek için `git blame --line-porcelain` çıktısını akış (stream) olarak okur.
* **Yazar Haritalama (Alias Resolution):** E-posta ve yazar isimlerini tekil kimliğe indirger.
* Filtre dışı bırakılan satırları (boşluklar veya yorumlar istenirse) blame analizinden düşebilir.

### Modül D: Reporter & Formatter

* Çıktıyı hesaplar: Yüzdeler, terminal renk çubukları (ASCII progress bars), JSON nesnesi veya Markdown tablosu.

---

## 3. Komut Satırı Arayüzü (CLI Spesifikasyonu)

```text
gitpulse [komut] [seçenekler]

Komutlar:
  all (varsayılan)    Hem kod hacmini hem katkı dağılımını gösterir.
  code                Sadece dil ve kod metriklerini (scc gibi) listeler.
  authors             Yalnızca geliştirici katkılarını ve sahiplikleri listeler.
  files               Dosya dosya detaylı kırılım verir.

Seçenekler:
  -i, --include <glob>       Dahil edilecek dosya desenleri (virgülle ayrılmış)
  -e, --exclude <glob>       Hariç tutulacak dosya desenleri (virgülle ayrılmış)
      --ext <extensions>     Sadece şu uzantılar (örn: ts,tsx,py,go)
      --exclude-generated    Lock ve build dosyalarını yok say [varsayılan: true]
      --no-ignore            .gitignore dosyasını dikkate alma
      --since <date>         Katkı geçmişini şu tarihten başlat (örn: "2 weeks ago")
      --until <date>         Katkı geçmişini şu tarihte bitir
      --alias <map...>       Yazar birleştirme (örn: "ali=Ali Veli")
  -f, --format <type>        Çıktı formatı: table | json | md [varsayılan: table]
  -h, --help                 Yardım menüsünü gösterir
  -v, --version              Versiyonu gösterir

```

---

## 4. Performans ve Güvenilirlik İlkeleri

1. **Bellek Güvenliği:** 100.000 satırlık dosyalar veya binlerce dosya incelenirken tüm çıktı diziye basılmaz, Node.js Stream / Readline arayüzüyle asenkron tüketilir.
2. **Git Bağımlılığı:** Depo bir Git reposu değilse `code` komutu yine de `scc` gibi çalışır; sadece Git tabanlı komutlar dostça hata mesajı verir.
3. **Deterministik Sonuç:** Dosya filtreleme bayrakları hem dosya sayımında hem de Git blame sürecinde birebir aynı kurallarla uygulanır.

```

---

Dokümanlar tam olarak hedeflediğin gibi; hem `scc` yeteneklerinde hem de kullanıcı kontrolünde esnek bayrak sistemine sahip bir mimariyi tanımlıyor.

Şimdi kodlamaya geçebiliriz. Bu CLI'ı **TypeScript / Node.js** ekosistemiyle (`commander`, `fast-glob`, `chalk`, `cli-table3`) geliştirmeye başlayalım mı? Proje yapısını ve ilk çekirdek modülleri kurmaya hazırım.

```
