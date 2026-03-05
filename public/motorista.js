const API_URL = 'http://localhost:3000/api';
let map;
let socket;
let motoristaId = 1; // ID do motorista (depois implementar login)
let status = false;
let watchId;
let corridaAtual = null;

document.addEventListener('DOMContentLoaded', () => {
    initMap();
    initSocket();
    buscarCorridasDisponiveis();
});

function initSocket() {
    socket = io('http://localhost:3000');
    
    socket.on('connect', () => {
        console.log('Conectado ao servidor');
    });
}

function initMap() {
    map = new google.maps.Map(document.getElementById('map'), {
        center: { lat: -23.550520, lng: -46.633308 },
        zoom: 14
    });
}

function toggleStatus() {
    status = !status;
    const btn = document.getElementById('btnStatus');
    
    if (status) {
        btn.className = 'btn-status status-online';
        btn.innerHTML = '🟢 Online';
        iniciarRastreamento();
    } else {
        btn.className = 'btn-status status-offline';
        btn.innerHTML = '🔴 Offline';
        pararRastreamento();
    }
}

function iniciarRastreamento() {
    if (navigator.geolocation) {
        watchId = navigator.geolocation.watchPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                
                // Atualizar posição no mapa
                if (window.motoristaMarker) {
                    window.motoristaMarker.setMap(null);
                }
                
                window.motoristaMarker = new google.maps.Marker({
                    position: { lat, lng },
                    map: map,
                    icon: {
                        url: 'https://maps.google.com/mapfiles/ms/icons/car.png',
                        scaledSize: new google.maps.Size(50, 50)
                    },
                    title: 'Sua posição'
                });
                
                map.setCenter({ lat, lng });
                
                // Enviar posição para o servidor
                socket.emit('atualizar-localizacao', {
                    motorista_id: motoristaId,
                    latitude: lat,
                    longitude: lng,
                    corrida_id: corridaAtual
                });
                
                // Atualizar no banco de dados
                atualizarPosicaoBanco(lat, lng);
            },
            (error) => {
                console.error('Erro ao rastrear:', error);
            },
            {
                enableHighAccuracy: true,
                maximumAge: 0,
                timeout: 5000
            }
        );
    }
}

function pararRastreamento() {
    if (watchId) {
        navigator.geolocation.clearWatch(watchId);
    }
}

async function atualizarPosicaoBanco(lat, lng) {
    try {
        await fetch(`${API_URL}/atualizar-posicao`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                motorista_id: motoristaId,
                latitude: lat,
                longitude: lng,
                status: status ? 'disponivel' : 'offline'
            })
        });
    } catch (error) {
        console.error('Erro ao atualizar posição:', error);
    }
}

async function buscarCorridasDisponiveis() {
    try {
        const response = await fetch(`${API_URL}/corridas-disponiveis`);
        const corridas = await response.json();
        
        const listaDiv = document.getElementById('listaCorridas');
        
        if (corridas.length > 0) {
            listaDiv.innerHTML = corridas.map(c => `
                <div class="corrida-card">
                    <p><strong>Origem:</strong> ${c.origem_endereco}</p>
                    <p><strong>Destino:</strong> ${c.destino_endereco}</p>
                    <p><strong>Distância:</strong> ${c.distancia_km} km</p>
                    <p><strong>Valor:</strong> R$ ${c.valor}</p>
                    <button onclick="aceitarCorrida(${c.id})" class="btn-primary">
                        Aceitar Corrida
                    </button>
                </div>
            `).join('');
        } else {
            listaDiv.innerHTML = '<p>Nenhuma corrida disponível no momento.</p>';
        }
        
        setTimeout(buscarCorridasDisponiveis, 10000); // Buscar a cada 10 segundos
        
    } catch (error) {
        console.error('Erro ao buscar corridas:', error);
    }
}

async function aceitarCorrida(corridaId) {
    try {
        const response = await fetch(`${API_URL}/aceitar-corrida`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                corrida_id: corridaId,
                motorista_id: motoristaId
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            corridaAtual = corridaId;
            document.getElementById('corridasDisponiveis').style.display = 'none';
            document.getElementById('corridaAtiva').style.display = 'block';
            
            // Buscar detalhes da corrida
            buscarDetalhesCorrida(corridaId);
        }
        
    } catch (error) {
        console.error('Erro ao aceitar corrida:', error);
    }
}

async function buscarDetalhesCorrida(corridaId) {
    try {
        const response = await fetch(`${API_URL}/corrida/${corridaId}`);
        const corrida = await response.json();
        
        document.getElementById('corridaAtivaDetalhes').innerHTML = `
            <p><strong>Passageiro:</strong> ${corrida.passageiro_nome}</p>
            <p><strong>Origem:</strong> ${corrida.origem_endereco}</p>
            <p><strong>Destino:</strong> ${corrida.destino_endereco}</p>
            <p><strong>Distância:</strong> ${corrida.distancia_km} km</p>
            <p><strong>Valor:</strong> R$ ${corrida.valor}</p>
            <button onclick="iniciarViagem()" class="btn-primary">Iniciar Viagem</button>
        `;
        
        // Desenhar rota no mapa
        desenharRota(
            { lat: corrida.origem_lat, lng: corrida.origem_lng },
            { lat: corrida.destino_lat, lng: corrida.destino_lng }
        );
        
    } catch (error) {
        console.error('Erro ao buscar detalhes:', error);
    }
}

function desenharRota(origem, destino) {
    const directionsService = new google.maps.DirectionsService();
    const directionsRenderer = new google.maps.DirectionsRenderer({
        map: map,
        suppressMarkers: false
    });
    
    directionsService.route({
        origin: origem,
        destination: destino,
        travelMode: 'DRIVING'
    }, (result, status) => {
        if (status === 'OK') {
            directionsRenderer.setDirections(result);
        }
    });
}