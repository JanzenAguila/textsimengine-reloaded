import React from 'react';
import { useParams } from "react-router-dom";

import { SERVER } from '../../config.js';
import { ThemeSelect } from '../../theme';

export default function Embed() {
	let { id } = useParams();
	let path = SERVER + "/exports/" + id + "/index.html";

	return (
		<div className="embed-page">
			<iframe id="htmlFrame" title="Story player" src={path} />
			<footer>
				<span>Made with <a href="/" target="_blank" rel="noopener noreferrer">TextSimEngine</a></span>
				<ThemeSelect />
			</footer>
		</div>
	);
}
