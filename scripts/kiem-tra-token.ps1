# Kiểm tra token API đăng bài mà không in token ra màn hình và không tạo bài nào.
# Chạy: chuột phải file > Run with PowerShell, hoặc: powershell -ExecutionPolicy Bypass -File .\kiem-tra-token.ps1
$secure = Read-Host 'Dán token (chỉ phần sau SEO_API_TOKEN=, không có Bearer, không có dấu ngoặc) rồi Enter' -AsSecureString
$token = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)).Trim().Trim('"').Trim("'")
Write-Host ("Độ dài token: " + $token.Length + " ký tự")
try {
    # Gửi body rỗng: đúng token -> 422 (thiếu dữ liệu, không tạo bài); sai token -> 401.
    Invoke-WebRequest -Uri 'https://maytracdia.store/api/posts' -Method Post -Body '{}' -ContentType 'application/json' `
        -Headers @{ Authorization = "Bearer $token"; Accept = 'application/json' } -UseBasicParsing | Out-Null
    $code = 200
} catch {
    $code = [int]$_.Exception.Response.StatusCode
}
switch ($code) {
    422 { Write-Host 'KẾT QUẢ: Token ĐÚNG (web trả 422). Lỗi nằm ở ô Giá trị trong n8n: phải là "Bearer " + token này.' -ForegroundColor Green }
    401 { Write-Host 'KẾT QUẢ: Web vẫn từ chối (401). Token khác với web đang dùng, hoặc hosting chưa chạy lại "php artisan optimize", hoặc proxy cắt header.' -ForegroundColor Red }
    503 { Write-Host 'KẾT QUẢ: API đang tắt (503): web chưa nạp SEO_API_TOKEN.' -ForegroundColor Yellow }
    default { Write-Host "KẾT QUẢ: mã HTTP $code" -ForegroundColor Yellow }
}
$token = $null
Read-Host 'Nhấn Enter để đóng'
