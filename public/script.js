// Configurações
const API_URL = 'http://localhost:3000/api';
let map;
let markers = [];
let origemAutocomplete, destinoAutocomplete;
let corridaAtual = null;
let socket;

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    initMap();
    initAutocomplete();
    initSocket();
    
    document.getElementById('solicitarBtn').addEventListener('click', solicitarCorrida);
});

function initSocket() {
    socket = io('http://localhost:3000');
    
    socket.on('connect', () => {
        console.log('Conectado ao servidor');
    });
}

function initMap() {
    // Coordenadas do centro de São Paulo
    const centro = { lat: -23.550520, lng: -46.633308 };
    
    map = new google.maps.Map(document.getElementById('map'), {
        center: centro,
        zoom: 13,
        styles: [
            {
                featureType: 'poi',
                elementType: 'labels',
                stylers: [{ visibility: 'off' }]
            }
        ]
    });
    
    // Adicionar marcador da localização atual
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const pos = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                
                new google.maps.Marker({
                    position: pos,
                    map: map,
                    icon: {
                        url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png',
                        scaledSize: new google.maps.Size(40, 40)
                    },
                    title: 'Você está aqui'
                });
                
                map.setCenter(pos);
                buscarMotoristasProximos(pos.lat, pos.lng);
            },
            () => {
                console.log('Erro ao obter localização');
            }
        );
    }
}

function initAutocomplete() {
    const origem = document.getElementById('origem');
    const destino = document.getElementById('destino');
    
    origemAutocomplete = new google.maps.places.Autocomplete(origem);
    destinoAutocomplete = new google.maps.places.Autocomplete(destino);
    
    origemAutocomplete.addListener('place_changed', () => {
        const place = origemAutocomplete.getPlace();
        if (place.geometry) {
            adicionarMarcador(place.geometry.location, 'origem');
        }
    });
    
    destinoAutocomplete.addListener('place_changed', () => {
        const place = destinoAutocomplete.getPlace();
        if (place.geometry) {
            adicionarMarcador(place.geometry.location, 'destino');
        }
    });
}

function adicionarMarcador(location, tipo) {
    // Remover marcador anterior do mesmo tipo
    if (markers[tipo]) {
        markers[tipo].setMap(null);
    }
    
    const icon = tipo === 'origem' 
        ? 'https://maps.google.com/mapfiles/ms/icons/green-dot.png'
        : 'https://maps.google.com/mapfiles/ms/icons/red-dot.png';
    
    markers[tipo] = new google.maps.Marker({
        position: location,
        map: map,
        icon: {
            url: icon,
            scaledSize: new google.maps.Size(40, 40)
        },
        title: tipo === 'origem' ? 'Origem' : 'Destino'
    });
}

async function buscarMotoristasProximos(lat, lng) {
    try {
        const response = await fetch(`${API_URL}/motoristas-proximos`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ latitude: lat, longitude: lng, raio_km: 5 })
        });
        
        const motoristas = await response.json();
        
        // Mostrar lista de motoristas
        const listaDiv = document.getElementById('motoristasProximos');
        const listaUl = document.getElementById('listaMotoristas');
        
        if (motoristas.length > 0) {
            listaDiv.style.display = 'block';
            listaUl.innerHTML = motoristas.map(m => `
                <li>
                    <strong>${m.nome}</strong><br>
                    Distância: ${m.distancia_texto}<br>
                    Chega em: ${m.duracao_texto}
                </li>
            `).join('');
            
            // Adicionar marcadores dos motoristas no mapa
            motoristas.forEach(motorista => {
                if (!motorista.latitude || !motorista.longitude) return;
                
                const marker = new google.maps.Marker({
                    position: { lat: parseFloat(motorista.latitude), lng: parseFloat(motorista.longitude) },
                    map: map,
                    icon: {
                        url: 'https://maps.google.com/mapfiles/ms/icons/car.png',
                        scaledSize: new google.maps.Size(40, 40)
                    },
                    title: motorista.nome
                });
                
                markers[`motorista_${motorista.id}`] = marker;
            });
        } else {
            listaDiv.style.display = 'none';
        }
    } catch (error) {
        console.error('Erro ao buscar motoristas:', error);
    }
}

async function solicitarCorrida() {
    try {
        const origemPlace = origemAutocomplete.getPlace();
        const destinoPlace = destinoAutocomplete.getPlace();
        
        if (!origemPlace.geometry || !destinoPlace.geometry) {
            alert('Por favor, selecione endereços válidos');
            return;
        }
        
        // ID do passageiro (você pode implementar login depois)
        const passageiro_id = 1;
        
        const response = await fetch(`${API_URL}/solicitar-corrida`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                passageiro_id,
                origem_endereco: origemPlace.formatted_address,
                origem_lat: origemPlace.geometry.location.lat(),
                origem_lng: origemPlace.geometry.location.lng(),
                destino_endereco: destinoPlace.formatted_address,
                destino_lat: destinoPlace.geometry.location.lat(),
                destino_lng: destinoPlace.geometry.location.lng()
            })
        });
        
        const corrida = await response.json();
        corridaAtual = corrida.corrida_id;
        
        // Mostrar informações da corrida
        document.getElementById('corridaInfo').style.display = 'block';
        document.getElementById('corridaDetalhes').innerHTML = `
            <p><strong>Distância:</strong> ${corrida.distancia}</p>
            <p><strong>Tempo estimado:</strong> ${corrida.duracao}</p>
            <p><strong>Valor:</strong> R$ ${corrida.valor}</p>
            <p><strong>Status:</strong> Aguardando motorista...</p>
        `;
        
        // Desenhar rota no mapa
        desenharRota(
            { lat: origemPlace.geometry.location.lat(), lng: origemPlace.geometry.location.lng() },
            { lat: destinoPlace.geometry.location.lat(), lng: destinoPlace.geometry.location.lng() }
        );
        
        // Iniciar verificação de status da corrida
        verificarStatusCorrida();
        
    } catch (error) {
        console.error('Erro ao solicitar corrida:', error);
        alert('Erro ao solicitar corrida. Tente novamente.');
    }
}

function desenharRota(origem, destino) {
    const directionsService = new google.maps.DirectionsService();
    const directionsRenderer = new google.maps.DirectionsRenderer({
        map: map,
        suppressMarkers: true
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

async function verificarStatusCorrida() {
    if (!corridaAtual) return;
    
    try {
        const response = await fetch(`${API_URL}/corrida/${corridaAtual}`);
        const corrida = await response.json();
        
        if (corrida.motorista_id) {
            document.getElementById('corridaDetalhes').innerHTML += `
                <p><strong>Motorista:</strong> ${corrida.motorista_nome}</p>
                <p><strong>Contato:</strong> ${corrida.motorista_telefone}</p>
            `;
            
            // Rastrear motorista em tempo real
            socket.emit('rastrear-corrida', corridaAtual);
            
            socket.on(`localizacao-motorista-${corridaAtual}`, (dados) => {
                // Atualizar posição do motorista no mapa
                if (markers['motorista']) {
                    markers['motorista'].setMap(null);
                }
                
                markers['motorista'] = new google.maps.Marker({
                    position: { lat: dados.latitude, lng: dados.longitude },
                    map: map,
                    icon: {
                        url: 'https://maps.google.com/mapfiles/ms/icons/car.png',
                        scaledSize: new google.maps.Size(50, 50)
                    },
                    title: 'Seu motorista'
                });
            });
        }
        
        setTimeout(verificarStatusCorrida, 5000); // Verificar a cada 5 segundos
        
    } catch (error) {
        console.error('Erro ao verificar status:', error);
    }
}