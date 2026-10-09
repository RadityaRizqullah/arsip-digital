export interface DocumentVersion {
  version: string
  date: string
  author: string
  changes: string
  fileSize: string
}

export interface ArchiveDocument {
  id: string
  title: string
  documentNumber: string
  category: string
  year: number
  date: string
  fileType: "PDF" | "JPG" | "PNG"
  fileSize: string
  uploadedBy: string
  status: "archived" | "processing" | "needs_review"
  applicantName: string
  applicantNik: string
  rtRw: string
  verifiedBy?: string
  version: string
  versionsList: DocumentVersion[]
  description: string
  ocrConfidence: number
  tags: string[]
  ocrSnippet?: string
  storageLocation: string
}

export interface ActivityLog {
  id: string
  user: string
  role: string
  action: string
  documentTitle: string
  documentNumber: string
  timestamp: string
  type: "upload" | "verify" | "download" | "edit" | "search"
}

export interface CategorySummary {
  id: string
  name: string
  code: string
  count: number
  growth: string
  iconColor: string
  bgColor: string
  description: string
}

export const ARCHIVE_CATEGORIES: CategorySummary[] = [
  {
    id: "domisili",
    name: "Surat Ket. Domisili",
    code: "SKD",
    count: 384,
    growth: "+14% bln ini",
    iconColor: "text-emerald-600",
    bgColor: "bg-emerald-500/10",
    description: "Surat domisili perorangan, lembaga, usaha & tempat tinggal",
  },
  {
    id: "usaha",
    name: "Surat Ket. Usaha (SKU)",
    code: "SKU",
    count: 246,
    growth: "+8% bln ini",
    iconColor: "text-blue-600",
    bgColor: "bg-blue-500/10",
    description: "Keterangan izin usaha mikro dan UMKM warga kelurahan",
  },
  {
    id: "sktm",
    name: "Surat Ket. Tidak Mampu",
    code: "SKTM",
    count: 198,
    growth: "+5% bln ini",
    iconColor: "text-amber-600",
    bgColor: "bg-amber-500/10",
    description: "Rekomendasi bantuan sosial, KIS, dan beasiswa pendidikan",
  },
  {
    id: "kependudukan",
    name: "Kelahiran & Kematian",
    code: "SKK",
    count: 152,
    growth: "+12% bln ini",
    iconColor: "text-cyan-600",
    bgColor: "bg-cyan-500/10",
    description: "Pengantar akta kelahiran, pelaporan wafat & pemakaman",
  },
  {
    id: "pertanahan",
    name: "Letter C & Pertanahan",
    code: "LTC",
    count: 310,
    growth: "+3% bln ini",
    iconColor: "text-purple-600",
    bgColor: "bg-purple-500/10",
    description: "Buku register tanah desa/kelurahan, girik, dan riwayat tanah",
  },
  {
    id: "pengantar",
    name: "Pengantar Nikah & SKCK",
    code: "SPN",
    count: 130,
    growth: "+9% bln ini",
    iconColor: "text-rose-600",
    bgColor: "bg-rose-500/10",
    description: "Formulir N1-N4 pernikahan dan pengantar kepolisian",
  },
]

export const MOCK_DOCUMENTS: ArchiveDocument[] = [
  {
    id: "DOC-2025-001",
    title: "Surat Keterangan Domisili Usaha PT Cahaya Abadi",
    documentNumber: "503/042/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Usaha (SKU)",
    year: 2025,
    date: "12 Februari 2025",
    fileType: "PDF",
    fileSize: "2.4 MB",
    uploadedBy: "Budi Santoso (Staf Pelayanan)",
    status: "archived",
    applicantName: "Hendra Wijaya",
    applicantNik: "3273011405890002",
    rtRw: "RT 03 / RW 07",
    verifiedBy: "Lurah Sukajadi, S.AP",
    version: "v1.2",
    versionsList: [
      {
        version: "v1.2",
        date: "12 Feb 2025, 14:20",
        author: "Lurah Sukajadi, S.AP",
        changes: "Verifikasi tanda tangan digital & pengarsipan final",
        fileSize: "2.4 MB",
      },
      {
        version: "v1.1",
        date: "12 Feb 2025, 11:05",
        author: "Budi Santoso",
        changes: "Koreksi metadata hasil OCR & nomor registrasi kelurahan",
        fileSize: "2.4 MB",
      },
      {
        version: "v1.0",
        date: "12 Feb 2025, 09:30",
        author: "Budi Santoso",
        changes: "Unggahan berkas scan asli hasil layanan loket",
        fileSize: "2.3 MB",
      },
    ],
    description: "Surat Keterangan Domisili Usaha untuk keperluan pembukaan rekening bank operasional dan perpanjangan izin edar.",
    ocrConfidence: 98.4,
    tags: ["Domisili Usaha", "PT Cahaya Abadi", "2025", "RW 07", "Legalitas"],
    ocrSnippet: "PEMERINTAH KOTA BANDUNG - KECAMATAN SUKAJADI - KELURAHAN SUKAJADI. Yang bertanda tangan di bawah ini Lurah Sukajadi menerangkan bahwa: Nama: Hendra Wijaya, Bertindak atas nama PT Cahaya Abadi, beralamat di Jl. Sukajadi No. 120 RT 03 RW 07...",
    storageLocation: "Rak Digital / 2025 / SKU / 503-042",
  },
  {
    id: "DOC-2025-002",
    title: "Surat Keterangan Domisili Tempat Tinggal Warga",
    documentNumber: "470/115/Kel.Sukajadi/I/2025",
    category: "Surat Ket. Domisili",
    year: 2025,
    date: "28 Januari 2025",
    fileType: "PDF",
    fileSize: "1.8 MB",
    uploadedBy: "Siti Rahmawati (Operator)",
    status: "archived",
    applicantName: "Ahmad Maulana",
    applicantNik: "3273012908950004",
    rtRw: "RT 05 / RW 02",
    verifiedBy: "Sekretaris Kelurahan",
    version: "v1.0",
    versionsList: [
      {
        version: "v1.0",
        date: "28 Jan 2025, 10:15",
        author: "Siti Rahmawati",
        changes: "Arsip langsung dari loket pelayanan terpadu",
        fileSize: "1.8 MB",
      },
    ],
    description: "Surat keterangan tempat tinggal sementara untuk keperluan kelengkapan administrasi domisili pekerjaan.",
    ocrConfidence: 99.1,
    tags: ["Domisili Warga", "Ahmad Maulana", "2025", "RW 02"],
    ocrSnippet: "Menerangkan bahwa Saudara Ahmad Maulana, NIK: 3273012908950004 adalah benar penduduk yang berdomisili di Jalan Karang Tineung No. 45 RT 05 RW 02 Kelurahan Sukajadi...",
    storageLocation: "Rak Digital / 2025 / SKD / 470-115",
  },
  {
    id: "DOC-2025-003",
    title: "Surat Keterangan Tidak Mampu (SKTM) - Beasiswa Kuliah",
    documentNumber: "401/088/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Tidak Mampu",
    year: 2025,
    date: "08 Februari 2025",
    fileType: "PDF",
    fileSize: "1.5 MB",
    uploadedBy: "Budi Santoso (Staf Pelayanan)",
    status: "archived",
    applicantName: "Rina Kusuma Dewi",
    applicantNik: "3273016401030007",
    rtRw: "RT 02 / RW 09",
    verifiedBy: "Kasi Kesejahteraan Sosial",
    version: "v1.1",
    versionsList: [
      {
        version: "v1.1",
        date: "08 Feb 2025, 13:00",
        author: "Budi Santoso",
        changes: "Penambahan lampiran Surat Pengantar RT/RW",
        fileSize: "1.5 MB",
      },
    ],
    description: "Rekomendasi bantuan pendidikan program Kartu Indonesia Pintar (KIP) Kuliah Perguruan Tinggi Negeri.",
    ocrConfidence: 97.8,
    tags: ["SKTM", "Beasiswa", "Rina Kusuma Dewi", "2025", "KIP Kuliah"],
    ocrSnippet: "Berdasarkan data DTKS dan surat pengantar Ketua RT 02 RW 09, keluarga atas nama Rina Kusuma Dewi tergolong keluarga pra-sejahtera untuk pengajuan beasiswa KIP Kuliah...",
    storageLocation: "Rak Digital / 2025 / SKTM / 401-088",
  },
  {
    id: "DOC-2025-004",
    title: "Surat Pengantar Catatan Kepolisian (SKCK)",
    documentNumber: "300/054/Kel.Sukajadi/II/2025",
    category: "Pengantar Nikah & SKCK",
    year: 2025,
    date: "10 Februari 2025",
    fileType: "PDF",
    fileSize: "1.2 MB",
    uploadedBy: "Budi Santoso (Staf Pelayanan)",
    status: "needs_review",
    applicantName: "Fajar Pratama",
    applicantNik: "3273011002980001",
    rtRw: "RT 01 / RW 04",
    version: "v1.0",
    versionsList: [
      {
        version: "v1.0",
        date: "10 Feb 2025, 15:40",
        author: "Budi Santoso",
        changes: "Unggahan berkas scan loket - Menunggu validasi NIK Dukcapil",
        fileSize: "1.2 MB",
      },
    ],
    description: "Pengantar pembuatan SKCK untuk persyaratan pendaftaran seleksi Calon Pegawai Negeri Sipil (CPNS).",
    ocrConfidence: 94.2,
    tags: ["Pengantar SKCK", "Fajar Pratama", "CPNS", "2025"],
    ocrSnippet: "Surat pengantar untuk penerbitan Surat Keterangan Catatan Kepolisian di Polsek Sukajadi bagi pemohon bernama Fajar Pratama...",
    storageLocation: "Antrean Verifikasi / 2025 / SP-SKCK",
  },
  {
    id: "DOC-2025-005",
    title: "Buku Register Letter C Persil No. 42 Blok D.II",
    documentNumber: "593/LTC-042/Kel.Sukajadi/2024",
    category: "Letter C & Pertanahan",
    year: 2024,
    date: "15 November 2024",
    fileType: "PDF",
    fileSize: "6.8 MB",
    uploadedBy: "Rahmat Hidayat (Kasi Pemerintahan)",
    status: "archived",
    applicantName: "Ahli Waris Somawidjaja",
    applicantNik: "3273010101600005",
    rtRw: "RT 04 / RW 06",
    verifiedBy: "Lurah Sukajadi, S.AP",
    version: "v2.0",
    versionsList: [
      {
        version: "v2.0",
        date: "15 Nov 2024, 16:30",
        author: "Rahmat Hidayat",
        changes: "Digitalisasi arsip fisik lembar Letter C resolusi tinggi & peta blok",
        fileSize: "6.8 MB",
      },
      {
        version: "v1.0",
        date: "10 Nov 2023, 09:12",
        author: "Rahmat Hidayat",
        changes: "Scan dokumen lama buku desa",
        fileSize: "4.1 MB",
      },
    ],
    description: "Salinan digital resmi Buku Letter C Kelurahan Sukajadi Kohir 42 Persil 18b luas 420 m2 atas nama Somawidjaja.",
    ocrConfidence: 96.5,
    tags: ["Letter C", "Buku Tanah", "Persil 42", "Somawidjaja", "Pertanahan"],
    ocrSnippet: "REKAPITULASI BUKU LETTER C DESA/KELURAHAN SUKAJADI Kohir Nomor 42 Persil D.II Klas S.I Luas 420 M2 Atas Nama Wajib Pajak: Somawidjaja...",
    storageLocation: "Arsip Pertanahan / Letter-C / Blok-D / 042",
  },
  {
    id: "DOC-2025-006",
    title: "Surat Keterangan Kematian (Alm. Bapak Suryana)",
    documentNumber: "474.3/019/Kel.Sukajadi/I/2025",
    category: "Kelahiran & Kematian",
    year: 2025,
    date: "18 Januari 2025",
    fileType: "JPG",
    fileSize: "2.1 MB",
    uploadedBy: "Siti Rahmawati (Operator)",
    status: "archived",
    applicantName: "Ibu Maryati (Istri Pelapor)",
    applicantNik: "3273014503620003",
    rtRw: "RT 06 / RW 03",
    verifiedBy: "Sekretaris Kelurahan",
    version: "v1.0",
    versionsList: [
      {
        version: "v1.0",
        date: "18 Jan 2025, 11:30",
        author: "Siti Rahmawati",
        changes: "Arsip surat pelaporan kematian dan pengantar Akta Kematian Disdukcapil",
        fileSize: "2.1 MB",
      },
    ],
    description: "Surat keterangan kematian untuk kepengurusan Akta Kematian Disdukcapil dan klaim asuransi Taspen.",
    ocrConfidence: 99.4,
    tags: ["Kematian", "Akta Kematian", "Suryana", "2025", "Taspen"],
    ocrSnippet: "Telah meninggal dunia pada hari Jumat tanggal 17 Januari 2025 di Rumah Sakit Hasan Sadikin, atas nama: Suryana, Umur: 68 Tahun...",
    storageLocation: "Rak Digital / 2025 / SKK / 474-019",
  },
  {
    id: "DOC-2025-007",
    title: "Surat Pengantar Permohonan Pernikahan (Model N1-N4)",
    documentNumber: "474.2/028/Kel.Sukajadi/II/2025",
    category: "Pengantar Nikah & SKCK",
    year: 2025,
    date: "05 Februari 2025",
    fileType: "PDF",
    fileSize: "3.2 MB",
    uploadedBy: "Budi Santoso (Staf Pelayanan)",
    status: "archived",
    applicantName: "Dimas Anggara & Annisa Putri",
    applicantNik: "3273012207960002",
    rtRw: "RT 02 / RW 05",
    verifiedBy: "Kasi Pelayanan Umum",
    version: "v1.0",
    versionsList: [
      {
        version: "v1.0",
        date: "05 Feb 2025, 14:10",
        author: "Budi Santoso",
        changes: "Berkas lengkap N1, N2, N4 dan persetujuan calon pengantin",
        fileSize: "3.2 MB",
      },
    ],
    description: "Dokumen pengantar nikah ke Kantor Urusan Agama (KUA) Kecamatan Sukajadi.",
    ocrConfidence: 98.9,
    tags: ["Pengantar Nikah", "KUA", "Model N1-N4", "Dimas Anggara", "2025"],
    ocrSnippet: "FORMULIR PERMOHONAN KEHENDAK NIKAH (MODEL N1 & N4) Kecamatan Sukajadi. Calon Mempelai Pria: Dimas Anggara, Calon Mempelai Wanita: Annisa Putri...",
    storageLocation: "Rak Digital / 2025 / NIKAH / 474-028",
  },
  {
    id: "DOC-2025-008",
    title: "Surat Keterangan Pindah Domisili WNI (SKPWNI)",
    documentNumber: "475/031/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Domisili",
    year: 2025,
    date: "09 Februari 2025",
    fileType: "PDF",
    fileSize: "1.9 MB",
    uploadedBy: "Budi Santoso (Staf Pelayanan)",
    status: "processing",
    applicantName: "Bambang Sudarsono",
    applicantNik: "3273011809820006",
    rtRw: "RT 04 / RW 01",
    version: "v1.0",
    versionsList: [
      {
        version: "v1.0",
        date: "09 Feb 2025, 16:20",
        author: "Budi Santoso",
        changes: "Unggah dokumen scan - Proses OCR & Ekstraksi Metadata Sedang Berjalan",
        fileSize: "1.9 MB",
      },
    ],
    description: "Permohonan kepindahan domisili keluarga ke Kota Surabaya Jawa Timur.",
    ocrConfidence: 89.2,
    tags: ["Pindah Domisili", "SKPWNI", "Bambang Sudarsono", "2025"],
    ocrSnippet: "Surat Keterangan Pindah Warga Negara Indonesia antar Kabupaten/Kota. Daerah Tujuan: Kelurahan Gubeng, Kota Surabaya...",
    storageLocation: "Antrean OCR / 2025 / SKPWNI",
  },
]

export const MOCK_ACTIVITY_LOGS: ActivityLog[] = [
  {
    id: "ACT-001",
    user: "Lurah Sukajadi, S.AP",
    role: "Lurah",
    action: "Memverifikasi & Menandatangani",
    documentTitle: "Letter C No. 1420 Persil 12a Blok Sukagalih",
    documentNumber: "593/012/Kel.Sukajadi/II/2025",
    timestamp: "12 menit lalu",
    type: "verify",
  },
  {
    id: "ACT-002",
    user: "Siti Rahmawati",
    role: "Staf Pelayanan",
    action: "Mengunggah Dokumen Baru",
    documentTitle: "Surat Keterangan Usaha - Warung Barokah",
    documentNumber: "503/042/Kel.Sukajadi/II/2025",
    timestamp: "35 menit lalu",
    type: "upload",
  },
  {
    id: "ACT-003",
    user: "Budi Santoso",
    role: "Arsiparis",
    action: "Memperbarui Metadata & Tag",
    documentTitle: "SKTM Beasiswa Mahasiswa - Rina Kusuma",
    documentNumber: "401/088/Kel.Sukajadi/II/2025",
    timestamp: "1 jam lalu",
    type: "edit",
  },
  {
    id: "ACT-004",
    user: "Kasi Pemerintahan",
    role: "Pejabat Kelurahan",
    action: "Mengunduh Berkas Digital (PDF)",
    documentTitle: "Pengantar Nikah Model N1-N4 - Dimas Anggara",
    documentNumber: "474/028/Kel.Sukajadi/II/2025",
    timestamp: "2 jam lalu",
    type: "download",
  },
  {
    id: "ACT-005",
    user: "Dewi Lestari",
    role: "Staf Pelayanan",
    action: "Pencarian Dokumen Berdasarkan NIK",
    documentTitle: "Pencarian NIK: 3273016401030007 (SKTM)",
    documentNumber: "-",
    timestamp: "3 jam lalu",
    type: "search",
  },
]

export interface AdminUser {
  id: string
  nip: string
  name: string
  email: string
  role: "Administrator" | "Petugas Pelayanan" | "Arsiparis Kelurahan" | "Kasi Pemerintahan" | "Lurah / Seklur"
  department: string
  status: "active" | "inactive"
  lastLogin: string
  phone: string
  avatar?: string
}

export const MOCK_ADMIN_USERS: AdminUser[] = [
  {
    id: "USR-001",
    nip: "198203152006041002",
    name: "Drs. Hendra Gunawan, M.Si",
    email: "hendra.gunawan@bandung.go.id",
    role: "Lurah / Seklur",
    department: "Pimpinan Kelurahan",
    status: "active",
    lastLogin: "10 Okt 2026, 08:30 WIB",
    phone: "0812-3456-7890",
  },
  {
    id: "USR-002",
    nip: "198807212010011005",
    name: "Budi Santoso, S.STP",
    email: "budi.santoso@sukajadi.kelurahan.id",
    role: "Administrator",
    department: "Seksi TI & Pengelolaan Data",
    status: "active",
    lastLogin: "10 Okt 2026, 09:12 WIB",
    phone: "0813-8899-2211",
  },
  {
    id: "USR-003",
    nip: "199204122015022003",
    name: "Siti Rahmawati, A.Md",
    email: "siti.rahmawati@sukajadi.kelurahan.id",
    role: "Petugas Pelayanan",
    department: "Loket Pelayanan Terpadu (PATEN)",
    status: "active",
    lastLogin: "10 Okt 2026, 09:05 WIB",
    phone: "0857-1122-3344",
  },
  {
    id: "USR-004",
    nip: "198511092009031008",
    name: "Ahmad Fauzi, S.Sos",
    email: "ahmad.fauzi@sukajadi.kelurahan.id",
    role: "Arsiparis Kelurahan",
    department: "Sub Bagian Tata Usaha & Kearsipan",
    status: "active",
    lastLogin: "09 Okt 2026, 16:45 WIB",
    phone: "0819-0987-6543",
  },
  {
    id: "USR-005",
    nip: "197906182005011004",
    name: "H. Ridwan Kamiludin, S.IP",
    email: "ridwan.k@sukajadi.kelurahan.id",
    role: "Kasi Pemerintahan",
    department: "Seksi Pemerintahan & Trantib",
    status: "active",
    lastLogin: "09 Okt 2026, 14:20 WIB",
    phone: "0821-4433-2211",
  },
  {
    id: "USR-006",
    nip: "199401252018012001",
    name: "Dewi Lestari, S.Kom",
    email: "dewi.lestari@sukajadi.kelurahan.id",
    role: "Petugas Pelayanan",
    department: "Loket Pelayanan Terpadu (PATEN)",
    status: "active",
    lastLogin: "10 Okt 2026, 08:45 WIB",
    phone: "0878-6655-4433",
  },
  {
    id: "USR-007",
    nip: "199005142014021006",
    name: "Eko Prasetyo, A.Md",
    email: "eko.prasetyo@sukajadi.kelurahan.id",
    role: "Arsiparis Kelurahan",
    department: "Sub Bagian Tata Usaha & Kearsipan",
    status: "inactive",
    lastLogin: "01 Okt 2026, 11:10 WIB",
    phone: "0812-9988-7766",
  },
]

export interface TrashDocument {
  id: string
  title: string
  documentNumber: string
  category: string
  deletedAt: string
  deletedBy: string
  reason: string
  originalDate: string
  fileSize: string
  fileType: "PDF" | "JPG" | "PNG"
}

export const MOCK_TRASH_DOCUMENTS: TrashDocument[] = [
  {
    id: "TRASH-001",
    title: "Draft Surat Keterangan Usaha Percobaan (Duplikat)",
    documentNumber: "503/039/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Usaha (SKU)",
    deletedAt: "10 Okt 2026, 08:15 WIB",
    deletedBy: "Siti Rahmawati (Staf Pelayanan)",
    reason: "Dokumen ganda / pemohon mengulang pengajuan perbaikan nama",
    originalDate: "10 Februari 2025",
    fileSize: "1.2 MB",
    fileType: "PDF",
  },
  {
    id: "TRASH-002",
    title: "Surat Keterangan Domisili Salah Ketik NIK (Revisi Baru Dibuat)",
    documentNumber: "470/112/Kel.Sukajadi/I/2025",
    category: "Surat Ket. Domisili",
    deletedAt: "09 Okt 2026, 14:30 WIB",
    deletedBy: "Budi Santoso (Administrator)",
    reason: "Salah input NIK pemohon pada draf awal",
    originalDate: "27 Januari 2025",
    fileSize: "1.6 MB",
    fileType: "PDF",
  },
  {
    id: "TRASH-003",
    title: "Scan Bukti Pembayaran PBB Warga Buram / Tidak Terbaca",
    documentNumber: "973/004/Kel.Sukajadi/I/2025",
    category: "Letter C & Pertanahan",
    deletedAt: "08 Okt 2026, 11:20 WIB",
    deletedBy: "Ahmad Fauzi (Arsiparis)",
    reason: "Hasil scan berbayang dan tidak lolos verifikasi OCR",
    originalDate: "15 Januari 2025",
    fileSize: "4.8 MB",
    fileType: "JPG",
  },
  {
    id: "TRASH-004",
    title: "Surat Pengantar RT Kadaluwarsa",
    documentNumber: "400/019/Kel.Sukajadi/I/2025",
    category: "Surat Ket. Tidak Mampu",
    deletedAt: "05 Okt 2026, 16:00 WIB",
    deletedBy: "Dewi Lestari (Staf Pelayanan)",
    reason: "Masa berlaku pengantar RT lebih dari 3 bulan",
    originalDate: "05 Januari 2025",
    fileSize: "980 KB",
    fileType: "PDF",
  },
]

export interface AuditLogItem {
  id: string
  timestamp: string
  user: string
  role: string
  ipAddress: string
  actionType: "upload" | "edit" | "download" | "delete" | "restore" | "login" | "user_management"
  actionName: string
  targetResource: string
  details: string
  status: "SUCCESS" | "WARNING" | "INFO"
}

export const MOCK_AUDIT_LOG_ITEMS: AuditLogItem[] = [
  {
    id: "AUD-2026-1001",
    timestamp: "10 Okt 2026, 09:12 WIB",
    user: "Budi Santoso, S.STP",
    role: "Administrator",
    ipAddress: "192.168.1.104",
    actionType: "restore",
    actionName: "Memulihkan Dokumen",
    targetResource: "Surat Keterangan Domisili No. 470/115/Kel.Sukajadi/I/2025",
    details: "Mengembalikan dokumen dari tempat sampah ke arsip aktif",
    status: "SUCCESS",
  },
  {
    id: "AUD-2026-1002",
    timestamp: "10 Okt 2026, 09:05 WIB",
    user: "Siti Rahmawati, A.Md",
    role: "Petugas Pelayanan",
    ipAddress: "192.168.1.112",
    actionType: "login",
    actionName: "Autentikasi Pengguna",
    targetResource: "Sistem Portal Pelayanan",
    details: "Login berhasil via SSO Intranet Kelurahan",
    status: "INFO",
  },
  {
    id: "AUD-2026-1003",
    timestamp: "10 Okt 2026, 08:45 WIB",
    user: "Dewi Lestari, S.Kom",
    role: "Petugas Pelayanan",
    ipAddress: "192.168.1.115",
    actionType: "upload",
    actionName: "Unggah Arsip Digital",
    targetResource: "Surat Keterangan Usaha No. 503/042/Kel.Sukajadi/II/2025",
    details: "Upload berkas PDF (2.4 MB) + ekstraksi OCR otomatis (Confidence 98.4%)",
    status: "SUCCESS",
  },
  {
    id: "AUD-2026-1004",
    timestamp: "10 Okt 2026, 08:30 WIB",
    user: "Drs. Hendra Gunawan, M.Si",
    role: "Lurah / Seklur",
    ipAddress: "192.168.1.101",
    actionType: "download",
    actionName: "Unduh Berkas Resmi",
    targetResource: "Letter C No. 1420 Persil 12a Blok Sukagalih (PDF)",
    details: "Unduhan arsip terenkripsi untuk keperluan validasi BPN",
    status: "SUCCESS",
  },
  {
    id: "AUD-2026-1005",
    timestamp: "10 Okt 2026, 08:15 WIB",
    user: "Siti Rahmawati, A.Md",
    role: "Petugas Pelayanan",
    ipAddress: "192.168.1.112",
    actionType: "delete",
    actionName: "Soft Delete Dokumen",
    targetResource: "Draft SKU Percobaan No. 503/039/Kel.Sukajadi/II/2025",
    details: "Memindahkan berkas ke Tempat Sampah (Alasan: Dokumen Ganda)",
    status: "WARNING",
  },
  {
    id: "AUD-2026-1006",
    timestamp: "09 Okt 2026, 16:40 WIB",
    user: "Ahmad Fauzi, S.Sos",
    role: "Arsiparis Kelurahan",
    ipAddress: "192.168.1.108",
    actionType: "edit",
    actionName: "Ubah Metadata & Kategori",
    targetResource: "SKTM Beasiswa No. 401/088/Kel.Sukajadi/II/2025",
    details: "Memperbarui data RT/RW dari RT 01 menjadi RT 02 / RW 09 dan revisi tags",
    status: "SUCCESS",
  },
  {
    id: "AUD-2026-1007",
    timestamp: "09 Okt 2026, 14:15 WIB",
    user: "Budi Santoso, S.STP",
    role: "Administrator",
    ipAddress: "192.168.1.104",
    actionType: "user_management",
    actionName: "Perubahan Role Pegawai",
    targetResource: "Akun Pegawai: Ahmad Fauzi (NIP: 198511092009031008)",
    details: "Penyesuaian hak akses role kearsipan ke level Arsiparis Kelurahan",
    status: "INFO",
  },
  {
    id: "AUD-2026-1008",
    timestamp: "09 Okt 2026, 11:00 WIB",
    user: "H. Ridwan Kamiludin, S.IP",
    role: "Kasi Pemerintahan",
    ipAddress: "192.168.1.105",
    actionType: "download",
    actionName: "Unduh Berkas Resmi",
    targetResource: "Pengantar Nikah Model N1-N4 No. 474/028/Kel.Sukajadi/II/2025",
    details: "Unduhan arsip untuk verifikasi buku nikah KUA",
    status: "SUCCESS",
  },
]

export interface CategoryDetail {
  id: string
  code: string
  name: string
  description: string
  retentionPeriod: string
  classificationType: "Terbuka" | "Terbatas" | "Rahasia"
  totalDocuments: number
  status: "active" | "inactive"
  color: string
  iconName: string
}

export const MOCK_ADMIN_CATEGORIES: CategoryDetail[] = [
  {
    id: "CAT-001",
    code: "SM",
    name: "Surat Masuk",
    description: "Seluruh surat masuk dari dinas, instansi vertikal, kecamatan, dan pihak swasta",
    retentionPeriod: "5 Tahun",
    classificationType: "Terbuka",
    totalDocuments: 412,
    status: "active",
    color: "emerald",
    iconName: "Inbox",
  },
  {
    id: "CAT-002",
    code: "SK",
    name: "Surat Keluar",
    description: "Surat dinas resmi, nota dinas, edaran lurah, dan undangan rapat warga",
    retentionPeriod: "5 Tahun",
    classificationType: "Terbuka",
    totalDocuments: 385,
    status: "active",
    color: "blue",
    iconName: "Send",
  },
  {
    id: "CAT-003",
    code: "SKD",
    name: "Surat Keterangan Domisili",
    description: "Keterangan domisili perorangan, lembaga, yayasan, dan badan usaha",
    retentionPeriod: "3 Tahun",
    classificationType: "Terbuka",
    totalDocuments: 384,
    status: "active",
    color: "teal",
    iconName: "Home",
  },
  {
    id: "CAT-004",
    code: "SKTM",
    name: "Surat Keterangan Tidak Mampu (SKTM)",
    description: "Rekomendasi bantuan sosial, KIS, beasiswa KIP Kuliah, dan keringanan biaya RS",
    retentionPeriod: "3 Tahun",
    classificationType: "Terbatas",
    totalDocuments: 198,
    status: "active",
    color: "amber",
    iconName: "HeartHandshake",
  },
  {
    id: "CAT-005",
    code: "SKU",
    name: "Surat Keterangan Usaha (SKU)",
    description: "Keterangan perizinan usaha mikro warga, UMKM, dan permohonan modal KUR",
    retentionPeriod: "3 Tahun",
    classificationType: "Terbuka",
    totalDocuments: 246,
    status: "active",
    color: "indigo",
    iconName: "Briefcase",
  },
  {
    id: "CAT-006",
    code: "LTC",
    name: "Letter C & Pertanahan",
    description: "Buku register tanah kelurahan, girik, riwayat tanah, dan pengantar PTSL/BPN",
    retentionPeriod: "Permanen",
    classificationType: "Rahasia",
    totalDocuments: 310,
    status: "active",
    color: "purple",
    iconName: "FileCheck",
  },
  {
    id: "CAT-007",
    code: "SKK",
    name: "Kelahiran & Kematian",
    description: "Pengantar akta kelahiran, surat keterangan kematian, dan penguburan",
    retentionPeriod: "Permanen",
    classificationType: "Terbatas",
    totalDocuments: 152,
    status: "active",
    color: "cyan",
    iconName: "Users",
  },
  {
    id: "CAT-008",
    code: "SPN",
    name: "Pengantar Nikah & SKCK",
    description: "Formulir permohonan kehendak nikah (Model N1-N4) dan rekomendasi SKCK Polsek",
    retentionPeriod: "2 Tahun",
    classificationType: "Terbatas",
    totalDocuments: 130,
    status: "active",
    color: "rose",
    iconName: "FileText",
  },
  {
    id: "CAT-009",
    code: "SKAW",
    name: "Surat Keterangan Ahli Waris",
    description: "Surat kesaksian dan pernyataan ahli waris untuk pengurusan perbankan/harta",
    retentionPeriod: "Permanen",
    classificationType: "Rahasia",
    totalDocuments: 87,
    status: "active",
    color: "orange",
    iconName: "ShieldAlert",
  },
]

export interface DocumentVersionDetail {
  id: string
  docId: string
  docTitle: string
  docNumber: string
  category: string
  version: string
  createdAt: string
  author: string
  authorRole: string
  changesDescription: string
  fileSize: string
  isCurrent: boolean
  diffFields?: {
    field: string
    oldValue: string
    newValue: string
  }[]
}

export const MOCK_GLOBAL_VERSIONS: DocumentVersionDetail[] = [
  {
    id: "VER-001",
    docId: "DOC-2025-001",
    docTitle: "Surat Keterangan Domisili Usaha PT Cahaya Abadi",
    docNumber: "503/042/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Usaha (SKU)",
    version: "v1.2",
    createdAt: "10 Feb 2025, 14:10 WIB",
    author: "Budi Santoso, S.STP",
    authorRole: "Administrator",
    changesDescription: "Penambahan tanda tangan digital & stempel barcode validasi kelurahan",
    fileSize: "2.4 MB",
    isCurrent: true,
    diffFields: [
      { field: "Status Verifikasi", oldValue: "Draf Terdaftar", newValue: "Terverifikasi & Diarsipkan" },
      { field: "Lampiran", oldValue: "1 Dokumen Scan", newValue: "2 Dokumen (Scan + Barcode)" },
    ],
  },
  {
    id: "VER-002",
    docId: "DOC-2025-001",
    docTitle: "Surat Keterangan Domisili Usaha PT Cahaya Abadi",
    docNumber: "503/042/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Usaha (SKU)",
    version: "v1.1",
    createdAt: "09 Feb 2025, 11:30 WIB",
    author: "Siti Rahmawati, A.Md",
    authorRole: "Petugas Pelayanan",
    changesDescription: "Perbaikan koreksi penulisan nama direktur utama perusahaan",
    fileSize: "2.2 MB",
    isCurrent: false,
    diffFields: [
      { field: "Nama Pemohon", oldValue: "H. Hendrawan", newValue: "H. Hendrawan Suwandi" },
    ],
  },
  {
    id: "VER-003",
    docId: "DOC-2025-001",
    docTitle: "Surat Keterangan Domisili Usaha PT Cahaya Abadi",
    docNumber: "503/042/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Usaha (SKU)",
    version: "v1.0",
    createdAt: "08 Feb 2025, 09:15 WIB",
    author: "Dewi Lestari, S.Kom",
    authorRole: "Petugas Pelayanan",
    changesDescription: "Arsip perdana hasil scan dokumen fisik loket pelayanan",
    fileSize: "2.1 MB",
    isCurrent: false,
  },
  {
    id: "VER-004",
    docId: "DOC-2025-003",
    docTitle: "Surat Keterangan Tidak Mampu (SKTM) - Beasiswa Kuliah",
    docNumber: "401/088/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Tidak Mampu",
    version: "v1.1",
    createdAt: "08 Feb 2025, 13:00 WIB",
    author: "Ahmad Fauzi, S.Sos",
    authorRole: "Arsiparis Kelurahan",
    changesDescription: "Penambahan lampiran Surat Pengantar RT/RW dan perbaikan wilayah",
    fileSize: "1.5 MB",
    isCurrent: true,
    diffFields: [
      { field: "Wilayah RT/RW", oldValue: "RT 01 / RW 09", newValue: "RT 02 / RW 09" },
      { field: "Tag Berkas", oldValue: "SKTM, Beasiswa", newValue: "SKTM, Beasiswa, KIP Kuliah, 2025" },
    ],
  },
  {
    id: "VER-005",
    docId: "DOC-2025-003",
    docTitle: "Surat Keterangan Tidak Mampu (SKTM) - Beasiswa Kuliah",
    docNumber: "401/088/Kel.Sukajadi/II/2025",
    category: "Surat Ket. Tidak Mampu",
    version: "v1.0",
    createdAt: "07 Feb 2025, 10:20 WIB",
    author: "Siti Rahmawati, A.Md",
    authorRole: "Petugas Pelayanan",
    changesDescription: "Penerbitan surat keterangan rekomendasi awal",
    fileSize: "1.4 MB",
    isCurrent: false,
  },
  {
    id: "VER-006",
    docId: "DOC-2025-004",
    docTitle: "Buku Register Tanah Desa (Letter C No. 1420)",
    docNumber: "593/012/Kel.Sukajadi/II/2025",
    category: "Letter C & Pertanahan",
    version: "v2.0",
    createdAt: "05 Feb 2025, 15:45 WIB",
    author: "H. Ridwan Kamiludin, S.IP",
    authorRole: "Kasi Pemerintahan",
    changesDescription: "Pemindaian ulang resolusi tinggi 600 DPI & OCR teks kuno",
    fileSize: "8.6 MB",
    isCurrent: true,
    diffFields: [
      { field: "Resolusi Scan", oldValue: "150 DPI (Buram)", newValue: "600 DPI Ultra Clear" },
      { field: "OCR Confidence", oldValue: "74.5%", newValue: "99.4%" },
    ],
  },
]

export const USER_PROFILE = {
  name: "Budi Santoso, S.Sos",
  nip: "19880415 201101 1 003",
  role: "Staf Pelayanan & Pengelola Arsip",
  department: "Seksi Pemerintahan & Pelayanan Publik",
  office: "Kelurahan Sukajadi, Kota Bandung",
  email: "budi.santoso@sukajadi.kelurahan.go.id",
  phone: "0812-8902-3341",
  avatar: "/professional-avatar.jpg",
  joinedDate: "Maret 2021",
  totalUploaded: 142,
  totalReviewed: 98,
}
