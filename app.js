// تكوين Supabase
const supabaseUrl = 'https://jjwholvdpvprdgjcaqnr.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impqd2hvbHZkcHZwcmRnamNhcW5yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQwODYzMzYsImV4cCI6MjA3OTY2MjMzNn0.niFZIqFXzC-LbOGdrAJjxl3pBl2giz-hTfD8Tvi_SZE';

const supabase = supabase.createClient(supabaseUrl, supabaseKey);

// حالة التطبيق
let currentUser = null;

// تهيئة التطبيق
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    loadStatistics();
    loadCodes();
});

// تهيئة التطبيق
async function initializeApp() {
    showLoading();
    try {
        // يمكن إضافة مصادقة هنا إذا لزم الأمر
        console.log('تم تهيئة التطبيق بنجاح');
    } catch (error) {
        showMessage('خطأ في تهيئة التطبيق: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// إعداد مستمعي الأحداث
function setupEventListeners() {
    // الألسنة
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            switchTab(e.target.dataset.tab);
        });
    });

    // تحديث الأكواد
    document.getElementById('refreshCodes').addEventListener('click', loadCodes);
    
    // البحث والتصفية
    document.getElementById('searchCode').addEventListener('input', loadCodes);
    document.getElementById('statusFilter').addEventListener('change', loadCodes);
    
    // توليد الأكواد
    document.getElementById('generateCodes').addEventListener('click', generateCodes);
    document.getElementById('copyCodes').addEventListener('click', copyGeneratedCodes);
    
    // تغيير نوع الاشتراك
    document.getElementById('planType').addEventListener('change', updatePriceByPlan);
}

// تبديل الألسنة
function switchTab(tabName) {
    // إخفاء جميع المحتويات
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    
    // إلغاء تنشيط جميع الأزرار
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // إظهار المحتوى المحدد
    document.getElementById(tabName).classList.add('active');
    
    // تنشيط الزر المحدد
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
    
    // تحميل البيانات حسب التبويب
    if (tabName === 'codes') {
        loadCodes();
    } else if (tabName === 'users') {
        loadUsers();
    }
}

// تحديث السعر حسب نوع الاشتراك
function updatePriceByPlan() {
    const planType = document.getElementById('planType').value;
    const priceInput = document.getElementById('codePrice');
    
    const prices = {
        'trial': 0,
        'monthly': 3000,
        'yearly': 30000
    };
    
    priceInput.value = prices[planType] || 0;
}

// تحميل الإحصائيات
async function loadStatistics() {
    try {
        // إحصائيات الأكواد
        const { data: codes, error: codesError } = await supabase
            .from('app_activation_codes')
            .select('status, price');
        
        if (codesError) throw codesError;
        
        const availableCodes = codes.filter(c => c.status === 'available').length;
        const usedCodes = codes.filter(c => c.status === 'used').length;
        const totalRevenue = codes
            .filter(c => c.status === 'used')
            .reduce((sum, code) => sum + (code.price || 0), 0);
        
        // إحصائيات المستخدمين (افتراضي)
        const activeUsers = usedCodes;
        
        // تحديث الواجهة
        document.getElementById('availableCodes').textContent = availableCodes;
        document.getElementById('usedCodes').textContent = usedCodes;
        document.getElementById('activeUsers').textContent = activeUsers;
        document.getElementById('totalRevenue').textContent = totalRevenue.toLocaleString() + ' ريال';
        
    } catch (error) {
        console.error('Error loading statistics:', error);
        showMessage('خطأ في تحميل الإحصائيات', 'error');
    }
}

// تحميل الأكواد
async function loadCodes() {
    showLoading();
    try {
        const searchText = document.getElementById('searchCode').value;
        const statusFilter = document.getElementById('statusFilter').value;
        
        let query = supabase
            .from('app_activation_codes')
            .select('*')
            .order('created_at', { ascending: false });
        
        // تطبيق الفلتر حسب الحالة
        if (statusFilter) {
            query = query.eq('status', statusFilter);
        }
        
        // تطبيق البحث
        if (searchText) {
            query = query.ilike('code', `%${searchText}%`);
        }
        
        const { data: codes, error } = await query;
        
        if (error) throw error;
        
        displayCodes(codes);
        
    } catch (error) {
        console.error('Error loading codes:', error);
        showMessage('خطأ في تحميل الأكواد', 'error');
    } finally {
        hideLoading();
    }
}

// عرض الأكواد في الجدول
function displayCodes(codes) {
    const tbody = document.getElementById('codesTableBody');
    tbody.innerHTML = '';
    
    if (codes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center;">لا توجد أكواد</td></tr>';
        return;
    }
    
    codes.forEach(code => {
        const row = document.createElement('tr');
        
        const statusBadge = getStatusBadge(code.status);
        const actions = getCodeActions(code);
        
        row.innerHTML = `
            <td><strong>${code.code}</strong></td>
            <td>${getPlanTypeName(code.plan_type)}</td>
            <td>${code.price ? code.price.toLocaleString() + ' ريال' : 'مجاني'}</td>
            <td>${code.duration_days} يوم</td>
            <td>${statusBadge}</td>
            <td>${new Date(code.created_at).toLocaleDateString('ar-EG')}</td>
            <td>${actions}</td>
        `;
        
        tbody.appendChild(row);
    });
}

// تحميل المستخدمين
async function loadUsers() {
    showLoading();
    try {
        const { data: codes, error } = await supabase
            .from('app_activation_codes')
            .select('*')
            .eq('status', 'used')
            .order('used_at', { ascending: false });
        
        if (error) throw error;
        
        displayUsers(codes);
        
    } catch (error) {
        console.error('Error loading users:', error);
        showMessage('خطأ في تحميل المستخدمين', 'error');
    } finally {
        hideLoading();
    }
}

// عرض المستخدمين
function displayUsers(usedCodes) {
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = '';
    
    if (usedCodes.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center;">لا توجد بيانات مستخدمين</td></tr>';
        return;
    }
    
    usedCodes.forEach(code => {
        const row = document.createElement('tr');
        const endDate = new Date(code.used_at);
        endDate.setDate(endDate.getDate() + code.duration_days);
        
        const isActive = endDate > new Date();
        const statusBadge = isActive ? 
            '<span style="color: green;">● نشط</span>' : 
            '<span style="color: red;">● منتهي</span>';
        
        row.innerHTML = `
            <td>${code.used_by_device || 'غير معروف'}</td>
            <td>${code.code}</td>
            <td>${getPlanTypeName(code.plan_type)}</td>
            <td>${new Date(code.used_at).toLocaleDateString('ar-EG')}</td>
            <td>${endDate.toLocaleDateString('ar-EG')}</td>
            <td>${statusBadge}</td>
        `;
        
        tbody.appendChild(row);
    });
}

// توليد أكواد جديدة
async function generateCodes() {
    showLoading();
    try {
        const planType = document.getElementById('planType').value;
        const price = parseFloat(document.getElementById('codePrice').value) || 0;
        const quantity = parseInt(document.getElementById('codeQuantity').value) || 1;
        const notes = document.getElementById('codeNotes').value;
        
        if (quantity < 1 || quantity > 100) {
            throw new Error('الكمية يجب أن تكون بين 1 و 100');
        }
        
        const durationDays = getDurationByPlan(planType);
        const generatedCodes = [];
        
        // توليد الأكواد واحداً تلو الآخر
        for (let i = 0; i < quantity; i++) {
            const { data, error } = await supabase.rpc('create_app_activation_code', {
                p_plan_type: planType,
                p_duration_days: durationDays,
                p_price: price,
                p_created_by: 'admin'
            });
            
            if (error) throw error;
            
            if (data && data.success) {
                generatedCodes.push(data.code);
            }
        }
        
        // عرض النتائج
        displayGeneratedCodes(generatedCodes);
        showMessage(`تم توليد ${generatedCodes.length} كود بنجاح`, 'success');
        
        // تحديث الإحصائيات والقوائم
        loadStatistics();
        loadCodes();
        
    } catch (error) {
        console.error('Error generating codes:', error);
        showMessage('خطأ في توليد الأكواد: ' + error.message, 'error');
    } finally {
        hideLoading();
    }
}

// عرض الأكواد المولدة
function displayGeneratedCodes(codes) {
    const resultsContainer = document.getElementById('generationResults');
    const codesList = document.getElementById('generatedCodesList');
    
    codesList.innerHTML = '';
    
    codes.forEach(code => {
        const codeElement = document.createElement('div');
        codeElement.className = 'code-item';
        codeElement.textContent = code;
        codesList.appendChild(codeElement);
    });
    
    resultsContainer.style.display = 'block';
}

// نسخ الأكواد المولدة
async function copyGeneratedCodes() {
    const codes = Array.from(document.querySelectorAll('.code-item'))
        .map(item => item.textContent)
        .join('\n');
    
    try {
        await navigator.clipboard.writeText(codes);
        showMessage('تم نسخ الأكواد إلى الحافظة', 'success');
    } catch (error) {
        showMessage('خطأ في نسخ الأكواد', 'error');
    }
}

// دوال مساعدة
function getStatusBadge(status) {
    const badges = {
        'available': '<span style="color: green;">● متاح</span>',
        'used': '<span style="color: blue;">● مستخدم</span>',
        'expired': '<span style="color: red;">● منتهي</span>'
    };
    return badges[status] || status;
}

function getPlanTypeName(planType) {
    const names = {
        'trial': 'تجريبي',
        'monthly': 'شهري',
        'yearly': 'سنوي'
    };
    return names[planType] || planType;
}

function getDurationByPlan(planType) {
    const durations = {
        'trial': 7,
        'monthly': 30,
        'yearly': 365
    };
    return durations[planType] || 30;
}

function getCodeActions(code) {
    if (code.status === 'available') {
        return `<button class="btn btn-danger btn-sm" onclick="deleteCode('${code.code}')">حذف</button>`;
    }
    return '-';
}

// حذف الكود
async function deleteCode(code) {
    if (!confirm(`هل أنت متأكد من حذف الكود ${code}؟`)) {
        return;
    }
    
    showLoading();
    try {
        const { error } = await supabase
            .from('app_activation_codes')
            .delete()
            .eq('code', code);
        
        if (error) throw error;
        
        showMessage('تم حذف الكود بنجاح', 'success');
        loadCodes();
        loadStatistics();
        
    } catch (error) {
        console.error('Error deleting code:', error);
        showMessage('خطأ في حذف الكود', 'error');
    } finally {
        hideLoading();
    }
}

// إدارة التحميل والرسائل
function showLoading() {
    document.getElementById('loading').style.display = 'flex';
}

function hideLoading() {
    document.getElementById('loading').style.display = 'none';
}

function showMessage(text, type) {
    const messageEl = document.getElementById('message');
    messageEl.textContent = text;
    messageEl.className = `message ${type}`;
    messageEl.style.display = 'block';
    
    setTimeout(() => {
        messageEl.style.display = 'none';
    }, 5000);
}
