// ============================================
// CONFIGURAÇÕES GLOBAIS
// ============================================
let map;
let userMarker;
let userLocation = null;
let motoristasMarkers = [];
let motoristaSelecionado = null;
let bottomSheet;
let sheetHandle;
let isDragging = false;
let startY = 0;
let currentSheetState = 'expanded';

// ============================================
// INICIALIZAÇÃO
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 Inicializando app...');
    initMap();
    initBottomSheet();
    setupEventListeners();
    carregarMotoristasProximos();
});

// ============================================
// MAPA COM LEAFLET
// ============================================
function initMap() {
    // Coordenadas do Luena (Moxico)
    const luena = [-11.7833, 19.9167];
    
    map = L.map('map').setView(luena, 15);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: 'MoxicoTaxi'
    }).addTo(map);
    
    getUserLocation();
}

function getUserLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                
                console.log('📍 Localização:', userLocation);
                map.setView([userLocation.lat, userLocation.lng], 16);
                
                // Marcador do usuário
                const userIcon = L.divIcon({
                    html: `<div style="background: #4285F4; width: 24px; height: 24px; border-radius: 50%; border: 4px solid white; box-shadow: 0 0 20px #4285F4;"></div>`,
                    className: 'user-marker',
                    iconSize: [24, 24]
                });
                
                userMarker = L.marker([userLocation.lat, userLocation.lng], {
                    icon: userIcon
                }).addTo(map)
                  .bindPopup('Você está aqui!')
                  .openPopup();
                
                carregarMotoristasProximos();
            },
            (error) => {
                console.error('Erro de localização:', error);
                alert('⚠️ Ative a localização para usar o app');
            }
        );
    }
}

// ============================================
// CARREGAR MOTORISTAS
// ============================================
function carregarMotoristasProximos() {
    if (!userLocation) return;
    
    // Simular motoristas próximos
    const motoristas = [
        {
            id: 1,
            nome: 'João Silva',
            foto: 'https://randomuser.me/api/portraits/men/1.jpg',
            lat: userLocation.lat + 0.005,
            lng: userLocation.lng + 0.005,
            avaliacao: 4.9,
            carro: {
                modelo: 'Toyota Corolla',
                placa: 'ABC-24-12',
                cor: 'Branco',
                foto: 'https://images.unsplash.com/photo-1555952517-2e8e729e0b44?w=200',
                capacidade: 4,
                ar: true,
                wifi: true
            }
        },
        {
            id: 2,
            nome: 'Maria Santos',
            foto: 'https://randomuser.me/api/portraits/women/2.jpg',
            lat: userLocation.lat - 0.008,
            lng: userLocation.lng + 0.003,
            avaliacao: 4.8,
            carro: {
                modelo: 'Honda Fit',
                placa: 'DEF-56-78',
                cor: 'Prata',
                foto: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=200',
                capacidade: 5,
                ar: true,
                wifi: false
            }
        }
    ];
    
    // Limpar marcadores anteriores
    motoristasMarkers.forEach(marker => map.removeLayer(marker));
    motoristasMarkers = [];
    
    // Adicionar ao mapa
    motoristas.forEach(motorista => {
        // Ícone do carro
        const carIcon = L.divIcon({
            html: `<i class="bi bi-car-front-fill" style="font-size: 40px; color: #FDB813; filter: drop-shadow(0 5px 10px rgba(0,0,0,0.3));"></i>`,
            className: 'car-marker',
            iconSize: [40, 40]
        });
        
        const marker = L.marker([motorista.lat, motorista.lng], {
            icon: carIcon
        }).addTo(map);
        
        // Popup com info
        marker.bindPopup(`
            <div style="min-width: 200px;">
                <div class="flex items-center gap-2 mb-2">
                    <img src="${motorista.foto}" style="width: 40px; height: 40px; border-radius: 50%; border: 2px solid #FDB813;">
                    <div>
                        <b>${motorista.nome}</b><br>
                        <span>⭐ ${motorista.avaliacao}</span>
                    </div>
                </div>
                <p>${motorista.carro.modelo} • ${motorista.carro.placa}</p>
                <button onclick="selecionarMotorista(${motorista.id})" 
                        style="background: #FDB813; border: none; padding: 8px; width: 100%; border-radius: 10px; margin-top: 5px; font-weight: bold;">
                    Selecionar
                </button>
            </div>
        `);
        
        marker.on('click', () => selecionarMotorista(motorista.id));
        motoristasMarkers.push({ marker, ...motorista });
    });
    
    // Atualizar lista no bottom sheet
    atualizarListaMotoristas(motoristas);
}

function atualizarListaMotoristas(motoristas) {
    const container = document.getElementById('listaMotoristasProximos');
    if (!container) return;
    
    container.innerHTML = motoristas.map(m => `
        <div class="motorista-card flex items-center gap-3 p-3 border-2 border-taxi/20 rounded-xl cursor-pointer hover:border-taxi transition-all" 
             onclick="selecionarMotorista(${m.id})">
            <img src="${m.foto}" class="w-16 h-16 rounded-xl object-cover border-2 border-taxi">
            <div class="flex-1">
                <div class="flex justify-between">
                    <p class="font-bold">${m.nome}</p>
                    <span class="bg-taxi/20 px-2 py-1 rounded-full text-xs flex items-center gap-1">
                        <i class="bi bi-star-fill"></i> ${m.avaliacao}
                    </span>
                </div>
                <p class="text-sm text-gray-600">${m.carro.modelo} • ${m.carro.placa}</p>
                <div class="flex gap-2 text-xs mt-1">
                    <span><i class="bi bi-people"></i> ${m.carro.capacidade}</span>
                    ${m.carro.wifi ? '<span><i class="bi bi-wifi"></i> Wi-Fi</span>' : ''}
                    ${m.carro.ar ? '<span><i class="bi bi-snow"></i> A/C</span>' : ''}
                </div>
            </div>
        </div>
    `).join('');
}

// ============================================
// SELEÇÃO DE MOTORISTA
// ============================================
function selecionarMotorista(id) {
    console.log('✅ Motorista selecionado:', id);
    motoristaSelecionado = id;
    
    // Encontrar motorista
    const motorista = motoristasMarkers.find(m => m.id === id);
    if (!motorista) return;
    
    // Preencher dados
    document.getElementById('motoristaNomeSelecionado').textContent = motorista.nome;
    document.getElementById('motoristaAvaliacao').textContent = motorista.avaliacao;
    document.getElementById('motoristaCorridas').textContent = '1.024 corridas';
    document.getElementById('motoristaFoto').src = motorista.foto;
    document.getElementById('carroFoto').src = motorista.carro.foto;
    document.getElementById('carroModelo').textContent = motorista.carro.modelo;
    document.getElementById('carroPlaca').textContent = motorista.carro.placa;
    document.getElementById('carroCor').textContent = motorista.carro.cor;
    document.getElementById('carroAno').textContent = '2023';
    document.getElementById('carroCapacidade').textContent = motorista.carro.capacidade;
    document.getElementById('carroAr').textContent = motorista.carro.ar ? 'A/C' : 'Sem A/C';
    document.getElementById('carroWifi').textContent = motorista.carro.wifi ? 'Wi-Fi' : 'Sem Wi-Fi';
    
    // Mudar tela
    document.getElementById('telaSolicitar').classList.add('hidden');
    document.getElementById('telaMotoristaSelecionado').classList.remove('hidden');
    
    // Expandir sheet
    bottomSheet.style.transform = 'translateY(0)';
}

function voltarParaLista() {
    document.getElementById('telaSolicitar').classList.remove('hidden');
    document.getElementById('telaMotoristaSelecionado').classList.add('hidden');
}

function confirmarCorrida() {
    document.getElementById('telaMotoristaSelecionado').classList.add('hidden');
    document.getElementById('telaBuscando').classList.remove('hidden');
    
    setTimeout(() => {
        document.getElementById('telaBuscando').classList.add('hidden');
        document.getElementById('telaMotorista').classList.remove('hidden');
    }, 3000);
}

// ============================================
// BOTTOM SHEET
// ============================================
function initBottomSheet() {
    bottomSheet = document.getElementById('bottomSheet');
    sheetHandle = document.getElementById('sheetHandle');
    
    if (!bottomSheet || !sheetHandle) return;
    
    sheetHandle.addEventListener('touchstart', startDrag);
    sheetHandle.addEventListener('mousedown', startDrag);
    window.addEventListener('touchmove', drag);
    window.addEventListener('touchend', endDrag);
    window.addEventListener('mousemove', drag);
    window.addEventListener('mouseup', endDrag);
}

function startDrag(e) {
    e.preventDefault();
    isDragging = true;
    startY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
    bottomSheet.style.transition = 'none';
}

function drag(e) {
    if (!isDragging) return;
    e.preventDefault();
    
    const clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;
    const deltaY = clientY - startY;
    const newPosition = Math.max(0, Math.min(70, (deltaY / window.innerHeight * 100)));
    
    bottomSheet.style.transform = `translateY(${newPosition}%)`;
}

function endDrag() {
    if (!isDragging) return;
    isDragging = false;
    bottomSheet.style.transition = 'transform 0.3s ease-out';
    
    const transform = bottomSheet.style.transform;
    let currentPos = 0;
    
    if (transform && transform.includes('translateY')) {
        currentPos = parseFloat(transform.replace('translateY(', '').replace('%)', ''));
    }
    
    if (currentPos > 30) {
        bottomSheet.style.transform = 'translateY(60%)';
    } else {
        bottomSheet.style.transform = 'translateY(0)';
    }
}

// ============================================
// FUNÇÕES DE CONTATO
// ============================================
function ligarMotorista() {
    window.location.href = 'tel:+244923456789';
    console.log('📞 Ligando...');
}

function whatsappMotorista() {
    window.open('https://wa.me/244923456789', '_blank');
    console.log('💬 Abrindo WhatsApp...');
}

function videoChamada() {
    alert('📹 Iniciando videochamada com o motorista...');
}

// ============================================
// MENU E PERFIL
// ============================================
function toggleMenu() {
    const menu = document.getElementById('sideMenu');
    const overlay = document.getElementById('menuOverlay');
    
    if (menu && overlay) {
        menu.classList.toggle('open');
        overlay.classList.toggle('show');
        console.log('📱 Menu:', menu.classList.contains('open') ? 'aberto' : 'fechado');
    }
}

function closeMenu() {
    const menu = document.getElementById('sideMenu');
    const overlay = document.getElementById('menuOverlay');
    
    if (menu && overlay) {
        menu.classList.remove('open');
        overlay.classList.remove('show');
    }
}

function toggleProfileDropdown() {
    const dropdown = document.getElementById('profileDropdown');
    if (dropdown) {
        dropdown.classList.toggle('show');
        console.log('👤 Dropdown:', dropdown.classList.contains('show') ? 'aberto' : 'fechado');
    }
}

// ============================================
// NAVEGAÇÃO
// ============================================
function centralizarLocalizacao() {
    if (userLocation) {
        map.setView([userLocation.lat, userLocation.lng], 17);
    }
}

function cancelarBusca() {
    document.getElementById('telaBuscando').classList.add('hidden');
    document.getElementById('telaSolicitar').classList.remove('hidden');
}

function cancelarCorrida() {
    if (confirm('Deseja cancelar esta corrida?')) {
        document.getElementById('telaMotorista').classList.add('hidden');
        document.getElementById('telaSolicitar').classList.remove('hidden');
    }
}

// ============================================
// EVENT LISTENERS
// ============================================
function setupEventListeners() {
    // Fechar dropdown ao clicar fora
    window.addEventListener('click', (e) => {
        const dropdown = document.getElementById('profileDropdown');
        const profileBtn = document.querySelector('button[onclick="toggleProfileDropdown()"]');
        
        if (dropdown && profileBtn && !profileBtn.contains(e.target) && !dropdown.contains(e.target)) {
            dropdown.classList.remove('show');
        }
    });
    
    // Fechar menu com overlay
    const overlay = document.getElementById('menuOverlay');
    if (overlay) {
        overlay.addEventListener('click', closeMenu);
    }
    
    console.log('👂 Event listeners configurados');
}

// ============================================
// EXPORT
// ============================================
window.centralizarLocalizacao = centralizarLocalizacao;
window.solicitarCorrida = solicitarCorrida;
window.cancelarBusca = cancelarBusca;
window.cancelarCorrida = cancelarCorrida;
window.ligarMotorista = ligarMotorista;
window.whatsappMotorista = whatsappMotorista;
window.videoChamada = videoChamada;
window.selecionarMotorista = selecionarMotorista;
window.voltarParaLista = voltarParaLista;
window.confirmarCorrida = confirmarCorrida;
window.toggleMenu = toggleMenu;
window.closeMenu = closeMenu;
window.toggleProfileDropdown = toggleProfileDropdown;