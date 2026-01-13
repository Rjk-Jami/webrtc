import axios from 'axios';

const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://192.168.31.152:7000/api/v1',
    headers: {
        'Content-Type': 'application/json',
    },
});

export default api;
