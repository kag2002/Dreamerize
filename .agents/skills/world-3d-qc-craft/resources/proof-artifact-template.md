# Báo Cáo Chứng Minh QC Từng Sự Vật — `<MAP_TITLE>` (`<MAP_SLUG>`)

## 1. Tổng Quan Kiểm Chứng & Telemetry

| Chỉ số | Baseline (Pass 0) | Final (Pass N) | Gate |
| :--- | :---: | :---: | :---: |
| Lỗi vật lý / lơ lửng (**P0**) | `<N>` | **0** | `= 0` |
| Khối thô / cây nón-cầu / đá trơn (**P1**) | `<N>` | **0** | `= 0` |
| Vật liệu phẳng / bóng nhựa / thiếu rêu (**P2**) | `<N>` | **0** | `= 0` |
| Điểm trung bình vật thể (Object Craft) | `<X>/10` | **`<Y>/10`** | `≥ 9.0/10` |
| Điểm Soi Ảnh Thật 1:1 (Photorealism 1:1) | `<X>/10` | **`<Y>/10`** | `≥ 9.0/10` |
| Điểm Nghệ thuật, Màu sắc & Ngước nhìn (Look-Up Awe) | `<X>/10` | **`<Y>/10`** | `≥ 9.0/10` |
| Cảnh báo màu sắc / phơi sáng (`BLOWN_OUT` / `NEON`) | `<N>` | **0** | `= 0` |
| `pnpm lint` (`tsc --noEmit`) | — | **0 lỗi** | `= 0` |
| WebGL / Console Errors | `<N>` | **0** | `= 0` |
| Visible Meshes / Scene Triangles / Instances | `<m> / <t> / <i>` | `<m> / <t> / <i>` | Ổn định |
| Trạng thái Checkpoint (`qc-state.json`) | Pass 0 | Pass `<N>` | `ALL_GATES_PASSED` |

---

## 2. Đối Chiếu Ảnh Thật 1:1 (`REAL PHOTO | 3D RENDER`)

````carousel
![1:1 Real Photo Ref — <Landmark 1>](/absolute/path/to/artifact/proofs/refcompare/<id1>_ref1to1.jpg)
<!-- slide -->
![1:1 Real Photo Ref — <Landmark 2>](/absolute/path/to/artifact/proofs/refcompare/<id2>_ref1to1.jpg)
````

---

## 3. Chứng Minh Màu Sắc Tổng Quan 360° & Góc Ngước Nhìn ("Look-Up Awe")

````carousel
![Look-Up Awe 1 — <Zone>](/absolute/path/to/artifact/proofs/cinematic/<id>_lookup_1.jpg)
<!-- slide -->
![Look-Up Awe 2 — <Zone>](/absolute/path/to/artifact/proofs/cinematic/<id>_lookup_2.jpg)
<!-- slide -->
![360° Horizon — <Zone>](/absolute/path/to/artifact/proofs/cinematic/<id>_N.jpg)
````

---

## 3. Bằng Chứng Ảnh Cận Cảnh Từng Sự Vật & Công Trình (Object-by-Object Proof)

> Lưu ý: Mọi ảnh nhúng bên dưới phải được copy vào `<appDataDir>/brain/<conversation-id>/proofs/` trước khi nhúng bằng đường dẫn tuyệt đối.

### Sự vật 1: `<Object Name>` (`<Landmark>`)
- **Phân loại**: `Near-Large` / `Near-Small` / `Far-Large` / `Far-Small`
- **File sửa**: `[filename.ts](file:///abs/path/to/filename.ts#L10-L50)`
- **Lỗi trước khi sửa**: `<Mô tả P0/P1/P2>`
- **Cải tiến đã thực hiện**: `<Mô tả hình học, độ ngẫu nhiên, bo vát góc, PBR/rêu>`
- **Điểm thẩm định độc lập**: `X.X / 10` — **PASS**

````carousel
![Before vs After — <Object Name>](/absolute/path/to/artifact/proofs/<id>_compare.jpg)
<!-- slide -->
![Ground-Contact Check — <Object Name>](/absolute/path/to/artifact/proofs/<id>_ground.jpg)
<!-- slide -->
![Close-Up Detail — <Object Name>](/absolute/path/to/artifact/proofs/<id>_detail.jpg)
````

*(Lặp lại cho toàn bộ các sự vật đã sửa — không bỏ sót bất kỳ sự vật nào!)*
