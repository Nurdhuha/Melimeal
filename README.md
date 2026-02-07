# 🍎 Melimeal - Sistem Rekomendasi Menu Diet Cerdas

**Melimeal** adalah aplikasi berbasis web yang dirancang untuk membantu pengguna menentukan pola makan sehat yang dipersonalisasi. Aplikasi ini menghitung kebutuhan kalori harian, Status Gizi (IMT), dan memberikan rekomendasi menu makanan menggunakan pendekatan *Machine Learning* serta panduan diet diabetes.

## 🌟 Fitur Utama

* **Manajemen Pengguna**: Sistem Login dan Sign Up sederhana.
* **Pencatatan Data Kesehatan**: Input data antropometri (berat, tinggi), demografi, dan aktivitas fisik yang terintegrasi dengan **MongoDB Cloud**.
* **Analisis Kondisi Tubuh**:
    * Kalkulasi Indeks Massa Tubuh (IMT/BMI).
    * Penentuan Kebutuhan Energi Harian (BMR).
    * Penentuan Golongan Diet (I - VIII).
* **Rekomendasi Menu Cerdas**:
    * Menggunakan algoritma **Naive Bayes** untuk mencocokkan profil pengguna dengan menu yang tepat.
    * Filter otomatis berdasarkan **Pantangan** (Alergi Seafood, Kacang, dll).
    * Filter berdasarkan **Preferensi Diet** (Vegan, Vegetarian, Gluten Free, Rendah Karbo).
* **Konsultasi Virtual**: Chatbot simulasi dokter ("dr. Kinan") yang memberikan edukasi instan mengenai porsi dan jenis makanan.

## 🛠️ Teknologi yang Digunakan

* **Bahasa Pemrograman**: Python 3.11
* **Framework Web**: Streamlit
* **Database**: MongoDB Atlas (Cloud)
* **Machine Learning**: Scikit-Learn (Naive Bayes)
* **Data Processing**: Pandas, NumPy
* **Visualisasi/UI**: CSS Custom

## 📂 Struktur Proyek

```text
Melimeal/
├── .devcontainer/       # Konfigurasi environment container
├── data/                # Database lokal (JSON) untuk menu & porsi
│   ├── datapasien.json
│   ├── pedoman_porsi_diet.json
│   └── rekomendasi_menu.json
├── pages/               # Halaman-halaman aplikasi Streamlit
│   ├── chatdokter.py        # Fitur konsultasi
│   ├── menu_input_data.py   # Form input data kesehatan
│   └── rekomendasi_diet.py  # Output hasil rekomendasi
├── kelompokdiet.py      # Logika perhitungan BMR, Energi, & Golongan Diet
├── menuclassifier.py    # Logika Machine Learning & Filtering Menu
├── streamlit_app.py     # Halaman Utama (Login/Register)
├── style.css            # Kustomisasi tampilan UI
└── requirements.txt     # Daftar dependensi Python
