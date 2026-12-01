import 'regenerator-runtime/runtime.js';
import React from 'react';
import ReactDOM from 'react-dom';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App';
import { ThemeProvider } from './theme';

ReactDOM.render(
	<BrowserRouter>
		<ThemeProvider><App /></ThemeProvider>
	</BrowserRouter>
, document.getElementById('root'));
