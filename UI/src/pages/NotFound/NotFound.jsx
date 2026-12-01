import React from 'react';
import { ThemeSelect } from '../../theme';

export default function NotFound() {
	return (
		<div style={{"textAlign": "center"}}>
			<h1>Oops! The page you were looking for was not found.</h1>
			<a href="/">
				Go back to homepage
			</a>
			<p><ThemeSelect /></p>
		</div>
	);
}
