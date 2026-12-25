# Hướng dẫn đưa Thư viện VBA lên GitHub

## Trong gói này có gì
- `index.html`: trang chủ, chỉ thêm mục "Thư viện" ở menu và ở chân trang. Mọi phần khác giữ nguyên.
- `thu-vien/`: trang danh sách `/bio/thu-vien/` và trang chi tiết `/bio/thu-vien/doc-so-tien-thanh-chu/`.
- `thu-vien/data/products/*.json`: dữ liệu sản phẩm, mỗi sản phẩm một file.
- `tools/build-thu-vien.mjs`: script kiểm tra dữ liệu và dựng trang.
- `.github/workflows/thu-vien.yml`: GitHub tự chạy script, rồi đăng website.
- `.pages.yml`: form quản trị cho Pages CMS.

## Bước 1: Tạo nhánh riêng và tải file lên
1. Vào repo `duongvba/bio`.
2. Bấm nút nhánh `main` → gõ `thu-vien` → **Create branch: thu-vien**.
3. Đang ở nhánh `thu-vien`, bấm **Add file → Upload files**.
4. Kéo thả toàn bộ nội dung đã giải nén vào. Nhớ giữ nguyên các thư mục `thu-vien`, `tools` và `.github`.
5. Bấm **Commit changes**.

Lưu ý: thư mục `.github` và file `.pages.yml` bị Windows ẩn vì tên bắt đầu bằng dấu chấm. Nếu không thấy chúng, bật View → Show → Hidden items.

## Bước 2: Đưa add-in lên GitHub Releases
1. Trong repo, mở **Releases → Draft a new release**.
2. Ô Tag gõ `docso-v1.0`, chọn **Create new tag**. Tiêu đề: `Add-in DocSo 1.0`.
3. Kéo file `Add-inDocSo.xlam` vào ô đính kèm. Có thể kèm thêm `DocSo.bas` và `Mau test DocSo.xlsx`.
4. Bấm **Publish release**.
5. Chuột phải vào file `Add-inDocSo.xlam` trong release → **Copy link address**. Link sẽ có dạng:
   `https://github.com/duongvba/bio/releases/download/docso-v1.0/Add-inDocSo.xlam`
6. Mở `thu-vien/data/products/doc-so-tien-thanh-chu.json` (bấm biểu tượng bút chì), dán link vào `"fileUrl": ""`, rồi commit.

Khi chưa dán link, trang vẫn hiện, nhưng nút tải là "Link tải đang được chuẩn bị". Nút không bấm được.

## Bước 3: Bật đăng website bằng GitHub Actions
1. Vào **Settings → Pages → Build and deployment → Source**, chọn **GitHub Actions**.
2. Gộp nhánh vào main: **Pull requests → New → base: main ← compare: thu-vien → Create → Merge**.
3. Mở tab **Actions** và xem job "Dang website":
   - **Xanh**: website đã cập nhật.
   - **Đỏ**: bấm vào job để xem dòng lỗi, ví dụ link tải 404, sai đuôi file hoặc sai dung lượng. Website giữ nguyên bản cũ cho đến khi bạn sửa xong.

## Bước 4 (tùy chọn): Quản trị bằng Pages CMS
1. Vào https://app.pagescms.org và đăng nhập bằng GitHub.
2. Cấp quyền cho repo `bio`.
3. Mục **Thư viện VBA** hiện ra dưới dạng form để thêm, sửa hoặc ẩn sản phẩm (tắt "Công khai").
4. Mỗi lần bấm Save, Pages CMS commit vào repo. GitHub sẽ tự kiểm tra và dựng lại trang sau khoảng 1–2 phút.

## Quy tắc tự kiểm tra (script chặn nếu sai)
- Đuôi file chỉ được là: .xlam .xla .xlsm .xlsb .bas .cls .frm .zip .accdb.
- Dung lượng tối đa 100 MB, và phải khớp đúng số byte của file thật.
- Link tải phải là GitHub Releases của tài khoản duongvba, và phải mở được.
- Sản phẩm trả phí không được có link tải công khai. Trang sẽ hiện nút "Liên hệ mua qua Zalo".
- `published: false` thì không tạo trang. Trang cũ, nếu có, sẽ bị gỡ.
